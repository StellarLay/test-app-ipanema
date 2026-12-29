import { BadRequestException, ConflictException, Injectable } from '@nestjs/common'
import { and, eq, exists, gt, ne, or, sql } from 'drizzle-orm'
import {
  quote,
  weekday,
  weeklyDates,
  type BookingInput,
  type Discount,
  type Payment,
  type Slot,
} from '@ipanema/contracts'
import { Database, type Transaction } from '../../db/database.module.js'
import { bookings, halls, memberships, promos, requests } from '../../db/schema.js'
import { requireRow } from '../../libs/http.js'
import { accountByPhone, AuthService } from '../auth/auth.service.js'
import { BookingRepository, midnight } from './booking.repository.js'

async function resolveDiscount(
  tx: Transaction,
  companyId: string,
  input: BookingInput,
): Promise<Discount | undefined> {
  if (input.promoCode && input.discountPercent) throw new BadRequestException('Выберите одну скидку')
  if (input.discountPercent) return { percent: input.discountPercent }
  if (!input.promoCode) return
  const [promo] = await tx
    .select({ code: promos.code, percent: promos.percent })
    .from(promos)
    .where(and(eq(promos.companyId, companyId), eq(promos.code, input.promoCode), eq(promos.active, true)))
    .for('share')
  if (!promo) throw new BadRequestException('Промокод недействителен')
  return promo
}

/**
 * Сериализуем запись в один зал до проверки EXCLUDE. Две одновременные вставки
 * пересекающихся интервалов иначе могут взаимно заблокироваться на индексе GiST.
 * Другие залы остаются доступными для записи.
 */
async function validateSlot(
  tx: Transaction,
  companyId: string,
  slot: Slot,
  total: number,
  discount?: Discount | null,
) {
  const [hall] = await tx
    .select({ settings: halls.settings })
    .from(halls)
    .where(and(eq(halls.companyId, companyId), eq(halls.id, slot.hallId)))
    .for('no key update')
  const { settings } = requireRow(hall)
  const hours = settings.hours.find((item) => item.day === weekday(slot.date))
  if (!hours || slot.start < hours.start || slot.end > hours.end) {
    throw new ConflictException('Время вне расписания зала')
  }
  const origin = midnight(slot.date)
  const startsAt = new Date(origin + slot.start * 60000)
  const endsAt = new Date(origin + slot.end * 60000)
  if (startsAt.getTime() <= Date.now()) throw new ConflictException('Выберите время в будущем')
  const price = quote(settings, slot, discount)
  if (price.total !== total) throw new ConflictException('Цена изменилась. Проверьте новую сумму')
  return { hallId: slot.hallId, startsAt, endsAt, ...price, discount: price.discount ?? null }
}

@Injectable()
export class BookingService {
  constructor(
    private readonly database: Database,
    private readonly repository: BookingRepository,
    private readonly auth: AuthService,
  ) {}

  /**
   * Повтор с тем же ключом возвращает исходный ответ. Уникальный индекс ждёт
   * завершения параллельной заявки, а EXCLUDE защищает слот при разных ключах.
   */
  async create(userId: string, companyId: string, key: string, input: BookingInput) {
    if (input.clientPhone || input.discountPercent) await this.auth.requireAdmin(userId, companyId)
    const payload = { companyId, ...input }
    const identity = and(eq(requests.userId, userId), eq(requests.key, key))
    return this.database.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(requests)
        .values({ userId, key, payload })
        .onConflictDoNothing()
        .returning({ key: requests.key })
      if (!created) {
        const [saved] = await tx
          .select({ response: requests.response })
          .from(requests)
          .where(and(identity, eq(requests.payload, payload)))
        if (!saved?.response) throw new ConflictException('Ключ уже использован для другой заявки')
        return saved.response
      }
      const discount = await resolveDiscount(tx, companyId, input)
      const values = await validateSlot(tx, companyId, input.slot, input.total, discount)
      const clientId = input.clientPhone ? (await accountByPhone(tx, input.clientPhone)).id : userId
      // Одинаковый день недели и время дают одну цену на каждое занятие серии.
      const seriesSize = input.occurrences ?? 1
      const seriesId = seriesSize > 1 ? crypto.randomUUID() : null
      const visits = weeklyDates(input.slot.date, seriesSize).map((day) => ({
        ...values,
        companyId,
        clientId,
        seriesId,
        seriesSize,
        startsAt: new Date(midnight(day) + input.slot.start * 60000),
        endsAt: new Date(midnight(day) + input.slot.end * 60000),
      }))
      const records = await tx
        .insert(bookings)
        .values(visits)
        .returning({ id: bookings.id, startsAt: bookings.startsAt })
      records.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
      const booking = await this.repository.publish(tx, records[0].id, 'booking.created')
      for (const record of records.slice(1)) await this.repository.publish(tx, record.id, 'booking.created')
      await tx.update(requests).set({ response: booking }).where(identity)
      return booking
    })
  }

  /** При конфликте версии или времени транзакция откатывается вместе с переносом. */
  async move(companyId: string, bookingId: string, input: BookingInput & { version: number }) {
    return this.database.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(bookings)
        .where(and(eq(bookings.id, bookingId), eq(bookings.companyId, companyId)))
      const original = requireRow(row)
      const values = await validateSlot(tx, companyId, input.slot, input.total, original.discount)
      if (original.payment === 'paid' && original.total !== values.total) {
        throw new ConflictException('Для изменения оплаченной суммы сначала отметьте возврат')
      }
      const [record] = await tx
        .update(bookings)
        .set({ ...values, version: sql`${bookings.version} + 1` })
        .where(
          and(
            eq(bookings.companyId, companyId),
            eq(bookings.id, bookingId),
            eq(bookings.version, input.version),
            ne(bookings.status, 'cancelled'),
            gt(bookings.startsAt, sql`now()`),
          ),
        )
        .returning({ id: bookings.id })
      if (!record) throw new ConflictException('Бронь изменилась или уже началась')
      return this.repository.publish(tx, bookingId, 'booking.updated')
    })
  }

  /** Подтверждаем только ту версию, которую видел администратор. Повтор не создаёт новое событие. */
  async confirm(companyId: string, bookingId: string, version: number) {
    return this.database.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(bookings)
        .where(and(eq(bookings.companyId, companyId), eq(bookings.id, bookingId)))
        .for('update')
      const booking = requireRow(row)
      if (booking.status === 'confirmed') return this.repository.details(tx, bookingId)
      if (booking.status === 'cancelled') throw new ConflictException('Бронь отменена')
      if (booking.version !== version) throw new ConflictException('Бронь изменилась. Обновите страницу')
      if (booking.startsAt.getTime() <= Date.now()) throw new ConflictException('Бронирование уже началось')
      return this.repository.changeStatus(tx, bookingId, 'confirmed')
    })
  }

  /** Статус оплаты учитывается вручную и публикуется отдельной версией брони. */
  async changePayment(companyId: string, bookingId: string, payment: Payment, version: number) {
    return this.database.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(bookings)
        .where(and(eq(bookings.companyId, companyId), eq(bookings.id, bookingId)))
        .for('update')
      const booking = requireRow(row)
      if (booking.payment === payment) return this.repository.details(tx, bookingId)
      if (booking.version !== version) throw new ConflictException('Бронь изменилась. Обновите страницу')
      if (payment === 'refunded' && booking.payment !== 'paid')
        throw new ConflictException('Сначала отметьте оплату')
      if (payment === 'paid' && booking.status === 'cancelled') throw new ConflictException('Бронь отменена')
      await tx
        .update(bookings)
        .set({ payment, version: version + 1 })
        .where(eq(bookings.id, bookingId))
      return this.repository.publish(tx, bookingId, 'booking.updated')
    })
  }

  /** Отменить запись может её клиент или администратор компании. Повторная отмена безопасна. */
  async cancel(userId: string, companyId: string, bookingId: string, series = false) {
    return this.database.db.transaction(async (tx) => {
      const membership = tx
        .select()
        .from(memberships)
        .where(and(eq(memberships.userId, userId), eq(memberships.companyId, companyId)))
      const [record] = await tx
        .select({
          status: bookings.status,
          startsAt: bookings.startsAt,
          seriesId: bookings.seriesId,
          clientId: bookings.clientId,
        })
        .from(bookings)
        .where(
          and(
            eq(bookings.id, bookingId),
            eq(bookings.companyId, companyId),
            or(eq(bookings.clientId, userId), exists(membership)),
          ),
        )
        .for('update')
      const booking = requireRow(record)
      if (series && booking.seriesId) {
        const upcoming = await tx
          .select({ id: bookings.id })
          .from(bookings)
          .where(
            and(
              eq(bookings.companyId, companyId),
              eq(bookings.seriesId, booking.seriesId),
              eq(bookings.clientId, booking.clientId),
              gt(bookings.startsAt, sql`now()`),
              ne(bookings.status, 'cancelled'),
            ),
          )
          .for('update')
        for (const visit of upcoming) await this.repository.changeStatus(tx, visit.id, 'cancelled')
        return { ok: true }
      }
      if (booking.status === 'cancelled') return { ok: true }
      if (booking.startsAt.getTime() <= Date.now()) throw new ConflictException('Бронирование уже началось')
      await this.repository.changeStatus(tx, bookingId, 'cancelled')
      return { ok: true }
    })
  }
}

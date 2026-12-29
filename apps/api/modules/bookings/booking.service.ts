import { ConflictException, Injectable } from '@nestjs/common'
import { and, eq, exists, gt, ne, or, sql } from 'drizzle-orm'
import { quote, weekday, type bookingInput, type Slot } from '@ipanema/contracts'
import type { z } from 'zod'
import { Database, type Transaction } from '../../db/database.module.js'
import { bookings, halls, memberships, requests } from '../../db/schema.js'
import { requireRow } from '../../libs/http.js'
import { accountByPhone, AuthService } from '../auth/auth.service.js'
import { BookingRepository, midnight } from './booking.repository.js'

type Input = z.infer<typeof bookingInput>

/** Блокируем настройки зала до записи, чтобы тариф и график не изменились после проверки. */
async function validateSlot(tx: Transaction, companyId: string, slot: Slot, total: number) {
  const [hall] = await tx
    .select({ settings: halls.settings })
    .from(halls)
    .where(and(eq(halls.companyId, companyId), eq(halls.id, slot.hallId)))
    .for('share')
  const { settings } = requireRow(hall)
  const hours = settings.hours.find((item) => item.day === weekday(slot.date))
  if (!hours || slot.start < hours.start || slot.end > hours.end) {
    throw new ConflictException('Время вне расписания зала')
  }
  const origin = midnight(slot.date)
  const startsAt = new Date(origin + slot.start * 60000)
  const endsAt = new Date(origin + slot.end * 60000)
  if (startsAt.getTime() <= Date.now()) throw new ConflictException('Выберите время в будущем')
  const price = quote(settings, slot)
  if (price.total !== total) throw new ConflictException('Цена изменилась. Проверьте новую сумму')
  return { hallId: slot.hallId, startsAt, endsAt, ...price }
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
  async create(userId: string, companyId: string, key: string, input: Input) {
    if (input.clientPhone) await this.auth.requireAdmin(userId, companyId)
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
      const values = await validateSlot(tx, companyId, input.slot, input.total)
      const clientId = input.clientPhone ? (await accountByPhone(tx, input.clientPhone)).id : userId
      const [record] = await tx
        .insert(bookings)
        .values({ ...values, companyId, clientId })
        .returning({ id: bookings.id })
      const booking = await this.repository.publish(tx, record.id, 'booking.created')
      await tx.update(requests).set({ response: booking }).where(identity)
      return booking
    })
  }

  /** При конфликте версии или времени транзакция откатывается вместе с переносом. */
  async move(companyId: string, bookingId: string, input: Input & { version: number }) {
    return this.database.db.transaction(async (tx) => {
      const values = await validateSlot(tx, companyId, input.slot, input.total)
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

  /** Отменить запись может её клиент или администратор компании. Повторная отмена безопасна. */
  async cancel(userId: string, companyId: string, bookingId: string) {
    return this.database.db.transaction(async (tx) => {
      const membership = tx
        .select()
        .from(memberships)
        .where(and(eq(memberships.userId, userId), eq(memberships.companyId, companyId)))
      const [record] = await tx
        .select({ status: bookings.status, startsAt: bookings.startsAt })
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
      if (booking.status === 'cancelled') return { ok: true }
      if (booking.startsAt.getTime() <= Date.now()) throw new ConflictException('Бронирование уже началось')
      await this.repository.changeStatus(tx, bookingId, 'cancelled')
      return { ok: true }
    })
  }
}

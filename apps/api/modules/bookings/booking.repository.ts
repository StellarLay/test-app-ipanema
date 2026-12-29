import { Injectable } from '@nestjs/common'
import { and, eq, gte, lt, ne, sql, desc } from 'drizzle-orm'
import type { Booking, BookingEvent, Slot } from '@ipanema/contracts'
import { Database, type Transaction } from '../../db/database.module.js'
import { bookings, companies, halls, locations, outbox, users } from '../../db/schema.js'
import { requireRow } from '../../libs/http.js'

/** Даты в API относятся к Москве. В PostgreSQL хранятся абсолютные моменты времени. */
export function midnight(day: string) {
  return Date.parse(day + 'T00:00:00+03:00')
}

function toSlot(row: { hallId: string; startsAt: Date; endsAt: Date }): Slot {
  const date = new Date(row.startsAt.getTime() + 3 * 3600000).toISOString().slice(0, 10)
  const origin = midnight(date)
  return {
    hallId: row.hallId,
    date,
    start: (row.startsAt.getTime() - origin) / 60000,
    end: (row.endsAt.getTime() - origin) / 60000,
  }
}

function details(db: Database['db'] | Transaction) {
  return db
    .select({
      id: bookings.id,
      companyId: bookings.companyId,
      companyName: companies.name,
      hallId: bookings.hallId,
      settings: halls.settings,
      locationName: locations.name,
      phone: users.phone,
      startsAt: bookings.startsAt,
      endsAt: bookings.endsAt,
      status: bookings.status,
      version: bookings.version,
      total: bookings.total,
      parts: bookings.parts,
      discount: bookings.discount,
      payment: bookings.payment,
      seriesId: bookings.seriesId,
      seriesSize: bookings.seriesSize,
    })
    .from(bookings)
    .innerJoin(companies, eq(companies.id, bookings.companyId))
    .innerJoin(halls, eq(halls.id, bookings.hallId))
    .innerJoin(locations, eq(locations.id, halls.locationId))
    .innerJoin(users, eq(users.id, bookings.clientId))
}

type Row = Awaited<ReturnType<typeof details>>[number]

function toBooking({ settings, startsAt, endsAt, ...row }: Row): Booking {
  return { ...row, hallName: settings.name, ...toSlot({ ...row, startsAt, endsAt }) }
}

function activeOnDay(companyId: string, day: string) {
  const start = midnight(day)
  return and(
    eq(bookings.companyId, companyId),
    ne(bookings.status, 'cancelled'),
    gte(bookings.startsAt, new Date(start)),
    lt(bookings.startsAt, new Date(start + 86400000)),
  )
}

@Injectable()
export class BookingRepository {
  constructor(private readonly database: Database) {}

  async forClient(userId: string) {
    const rows = await details(this.database.db)
      .where(eq(bookings.clientId, userId))
      .orderBy(desc(bookings.startsAt))
    return rows.map(toBooking)
  }

  async forCompany(companyId: string, day: string) {
    const rows = await details(this.database.db).where(activeOnDay(companyId, day)).orderBy(bookings.startsAt)
    return rows.map(toBooking)
  }

  /** Публичная выборка не загружает телефоны, суммы и данные клиентов. */
  async busySlots(companyId: string, day: string) {
    const rows = await this.database.db
      .select({
        id: bookings.id,
        hallId: bookings.hallId,
        startsAt: bookings.startsAt,
        endsAt: bookings.endsAt,
      })
      .from(bookings)
      .where(activeOnDay(companyId, day))
    return rows.map((row) => ({ id: row.id, ...toSlot(row) }))
  }

  async details(tx: Transaction, bookingId: string) {
    const [row] = await details(tx).where(eq(bookings.id, bookingId))
    return toBooking(requireRow(row))
  }

  /** Снимок и событие сохраняются в транзакции изменения брони. Доставка начнётся после commit. */
  async publish(tx: Transaction, bookingId: string, type: BookingEvent['type']) {
    const booking = await this.details(tx, bookingId)
    await tx.insert(outbox).values({ payload: { type, booking } })
    return booking
  }

  async changeStatus(tx: Transaction, bookingId: string, status: 'confirmed' | 'cancelled') {
    await tx
      .update(bookings)
      .set({ status, version: sql`${bookings.version} + 1` })
      .where(eq(bookings.id, bookingId))
    return this.publish(tx, bookingId, status === 'cancelled' ? 'booking.cancelled' : 'booking.updated')
  }
}

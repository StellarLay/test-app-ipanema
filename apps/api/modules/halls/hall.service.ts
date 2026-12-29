import { Injectable } from '@nestjs/common'
import { and, eq, sql } from 'drizzle-orm'
import type { Calendar, HallInput } from '@ipanema/contracts'
import { Database } from '../../db/database.module.js'
import { companies, halls, memberships } from '../../db/schema.js'
import { requireRow } from '../../libs/http.js'
import { BookingRepository } from '../bookings/booking.repository.js'

@Injectable()
export class HallService {
  constructor(
    private readonly database: Database,
    private readonly bookings: BookingRepository,
  ) {}

  /** Компания и первая запись о полномочиях владельца появляются одновременно. */
  async createCompany(userId: string, name: string) {
    return this.database.db.transaction(async (tx) => {
      const [company] = await tx.insert(companies).values({ name }).returning()
      await tx.insert(memberships).values({ companyId: company.id, userId })
      return company
    })
  }

  async create(companyId: string, settings: HallInput) {
    const [hall] = await this.database.db.insert(halls).values({ companyId, settings }).returning()
    return { ...settings, id: hall.id }
  }

  async update(companyId: string, hallId: string, settings: HallInput) {
    const [hall] = await this.database.db
      .update(halls)
      .set({ settings })
      .where(and(eq(halls.companyId, companyId), eq(halls.id, hallId)))
      .returning()
    return { ...settings, id: requireRow(hall).id }
  }

  /** Публичная ссылка даёт доступ только к расписанию и занятости. */
  async calendar(value: string, day: string, isAdmin: boolean): Promise<Calendar> {
    const [record] = await this.database.db
      .select()
      .from(companies)
      .where(eq(isAdmin ? companies.id : companies.slug, value))
    const company = requireRow(record)
    const rows = await this.database.db
      .select()
      .from(halls)
      .where(eq(halls.companyId, company.id))
      .orderBy(sql`${halls.settings}->>'name'`)
    const list = rows.map((row) => ({ ...row.settings, id: row.id }))
    if (!isAdmin) {
      const busy = await this.bookings.busySlots(company.id, day)
      return { company, halls: list, busy, bookings: [] }
    }
    const bookings = await this.bookings.forCompany(company.id, day)
    const busy = bookings.map(({ id, hallId, date, start, end }) => ({ id, hallId, date, start, end }))
    return { company, halls: list, busy, bookings }
  }
}

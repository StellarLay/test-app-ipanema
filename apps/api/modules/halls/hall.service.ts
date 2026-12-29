import { Injectable, BadRequestException } from '@nestjs/common'
import { and, eq, sql } from 'drizzle-orm'
import { id, type Calendar, type HallInput } from '@ipanema/contracts'
import { Database } from '../../db/database.module.js'
import { companies, halls, memberships, locations } from '../../db/schema.js'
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
      // При одновременной регистрации одноимённых компаний повторяем выбор свободного адреса.
      const insertCompany = () =>
        tx
          .insert(companies)
          .values({ name, slug: sql`available_company_slug(${name})` })
          .onConflictDoNothing({ target: companies.slug })
          .returning({ id: companies.id, name: companies.name, slug: companies.slug })
      let [company] = await insertCompany()
      while (!company) [company] = await insertCompany()
      await tx.insert(memberships).values({ companyId: company.id, userId })
      await tx.insert(locations).values({ companyId: company.id, name: 'Основная площадка' })
      return company
    })
  }

  private async resolveLocation(companyId: string, locationId?: string) {
    const [location] = await this.database.db
      .select()
      .from(locations)
      .where(and(eq(locations.companyId, companyId), locationId ? eq(locations.id, locationId) : undefined))
      .orderBy(locations.name)
      .limit(1)
    if (!location) throw new BadRequestException('Выберите локацию этой компании')
    return location.id
  }

  async create(companyId: string, input: HallInput) {
    const { locationId, ...settings } = input
    const target = await this.resolveLocation(companyId, locationId)
    const [hall] = await this.database.db
      .insert(halls)
      .values({ companyId, settings, locationId: target })
      .returning()
    return { ...settings, id: hall.id, locationId: target }
  }

  async update(companyId: string, hallId: string, input: HallInput) {
    const { locationId, ...settings } = input
    const target = locationId ? await this.resolveLocation(companyId, locationId) : undefined
    const [hall] = await this.database.db
      .update(halls)
      .set({ settings, locationId: target })
      .where(and(eq(halls.companyId, companyId), eq(halls.id, hallId)))
      .returning()
    return { ...settings, id: requireRow(hall).id, locationId: hall.locationId }
  }

  /** Публичная ссылка даёт доступ только к расписанию и занятости. */
  async calendar(value: string, day: string, isAdmin: boolean): Promise<Calendar> {
    const column = isAdmin
      ? companies.id
      : id.safeParse(value).success
        ? companies.legacySlug
        : companies.slug
    const [record] = await this.database.db
      .select({ id: companies.id, name: companies.name, slug: companies.slug })
      .from(companies)
      .where(eq(column, value))
    const company = requireRow(record)
    const rows = await this.database.db
      .select()
      .from(halls)
      .where(eq(halls.companyId, company.id))
      .orderBy(sql`${halls.settings}->>'name'`)
    const places = await this.database.db
      .select()
      .from(locations)
      .where(eq(locations.companyId, company.id))
      .orderBy(locations.name)
    const list = rows.map((row) => ({ ...row.settings, id: row.id, locationId: row.locationId }))
    if (!isAdmin) {
      const busy = await this.bookings.busySlots(company.id, day)
      return { company, locations: places, halls: list, busy, bookings: [] }
    }
    const bookings = await this.bookings.forCompany(company.id, day)
    const busy = bookings.map(({ id, hallId, date, start, end }) => ({ id, hallId, date, start, end }))
    return { company, locations: places, halls: list, busy, bookings }
  }
}

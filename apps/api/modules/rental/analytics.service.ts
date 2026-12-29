import { BadRequestException, Injectable } from '@nestjs/common'
import { and, eq, gte, lt, sql } from 'drizzle-orm'
import { weekday, type HallStats } from '@ipanema/contracts'
import { Database } from '../../db/database.module.js'
import { bookings, halls } from '../../db/schema.js'
import { midnight } from '../bookings/booking.repository.js'

@Injectable()
export class AnalyticsService {
  constructor(private readonly database: Database) {}

  /**
   * Период включает обе даты аренды. Выручка — оплаченные записи за вычетом возвратов.
   * Отменённая оплаченная бронь учитывается до возврата, но не занимает время зала.
   */
  async report(companyId: string, from: string, to: string): Promise<HallStats[]> {
    const days = (midnight(to) - midnight(from)) / 86400000 + 1
    if (days < 1 || days > 366) throw new BadRequestException('Выберите период от 1 до 366 дней')
    const schedules = await this.database.db
      .select()
      .from(halls)
      .where(eq(halls.companyId, companyId))
      .orderBy(sql`${halls.settings}->>'name'`)
    const totals = await this.database.db
      .select({
        hallId: bookings.hallId,
        count: sql<number>`count(*) filter (where ${bookings.status} <> 'cancelled')`.mapWith(Number),
        bookedMinutes: sql<number>`sum(extract(epoch from ${bookings.endsAt} - ${bookings.startsAt}) / 60)
        filter (where ${bookings.status} <> 'cancelled')`.mapWith(Number),
        revenue: sql<number>`sum(${bookings.total}) filter (where ${bookings.payment} = 'paid')`.mapWith(
          Number,
        ),
        outstanding: sql<number>`sum(${bookings.total}) filter (where ${bookings.status} <> 'cancelled'
        and ${bookings.payment} <> 'paid')`.mapWith(Number),
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.companyId, companyId),
          gte(bookings.startsAt, new Date(midnight(from))),
          lt(bookings.startsAt, new Date(midnight(to) + 86400000)),
        ),
      )
      .groupBy(bookings.hallId)

    const byHall = new Map(totals.map((row) => [row.hallId, row]))
    const weekdays = Array.from({ length: days }, (_, index) => ((weekday(from) - 1 + index) % 7) + 1)
    return schedules.map((hall) => {
      const row = byHall.get(hall.id)
      const capacityMinutes = hall.settings.hours.reduce(
        (sum, item) => sum + weekdays.filter((day) => day === item.day).length * (item.end - item.start),
        0,
      )
      return {
        hallId: hall.id,
        name: hall.settings.name,
        locationId: hall.locationId,
        capacityMinutes,
        bookedMinutes: row?.bookedMinutes ?? 0,
        revenue: row?.revenue ?? 0,
        outstanding: row?.outstanding ?? 0,
        count: row?.count ?? 0,
      }
    })
  }
}

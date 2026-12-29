import { Injectable, InternalServerErrorException } from '@nestjs/common'
import { and, desc, eq, lt, sql } from 'drizzle-orm'
import type { BookingEvent, Incoming } from '@ipanema/contracts'
import { Database } from '../../db/database.module.js'
import { bookings, crmBookings, inbox, outbox } from '../../db/schema.js'
import { requireRow } from '../../libs/http.js'
import { BookingRepository } from '../bookings/booking.repository.js'
import { AuthService } from '../auth/auth.service.js'
import { sendWebhook } from './webhook.js'

@Injectable()
export class IntegrationService {
  private readonly failed = new Set<string>()

  constructor(
    private readonly database: Database,
    private readonly repository: BookingRepository,
    private readonly auth: AuthService,
  ) {}

  /** Обработка входящего события и смена статуса атомарны. Устаревшие версии не перезаписывают новые. */
  async receive(event: Incoming) {
    return this.database.db.transaction(async (tx) => {
      const [saved] = await tx
        .insert(inbox)
        .values({ id: event.eventId, payload: event })
        .onConflictDoNothing()
        .returning()
      if (!saved) return { duplicate: true }
      const [row] = await tx
        .select()
        .from(bookings)
        .where(and(eq(bookings.id, event.bookingId), eq(bookings.companyId, event.companyId)))
        .for('update')
      const booking = requireRow(row)
      if (
        booking.status === 'cancelled' ||
        booking.version !== event.version ||
        booking.status === event.status
      ) {
        return { ignored: true }
      }
      await this.repository.changeStatus(tx, event.bookingId, event.status)
      return { ok: true }
    })
  }

  /** Имитатор CRM применяет только более свежую версию, даже при доставке событий не по порядку. */
  async receiveInCrm(event: BookingEvent & { eventId: string }) {
    const { booking, eventId } = event
    if (process.env.CRM_FAIL_ONCE === 'true' && !this.failed.has(eventId)) {
      this.failed.add(eventId)
      throw new InternalServerErrorException('Сбой CRM')
    }
    await this.database.db
      .insert(crmBookings)
      .values({ id: booking.id, version: booking.version, payload: event })
      .onConflictDoUpdate({
        target: crmBookings.id,
        set: { version: booking.version, payload: event },
        setWhere: lt(crmBookings.version, booking.version),
      })
    return { ok: true }
  }

  events(companyId: string) {
    return this.database.db
      .select()
      .from(outbox)
      .where(eq(sql<string>`${outbox.payload}->'booking'->>'companyId'`, companyId))
      .orderBy(desc(outbox.nextAttempt))
      .limit(50)
  }

  async sendFromCrm(userId: string, event: Incoming) {
    await this.auth.requireAdmin(userId, event.companyId)
    const [record] = await this.database.db
      .select()
      .from(crmBookings)
      .where(
        and(
          eq(crmBookings.id, event.bookingId),
          eq(sql<string>`${crmBookings.payload}->'booking'->>'companyId'`, event.companyId),
        ),
      )
    requireRow(record)
    return sendWebhook('http://127.0.0.1:3000/api/webhooks/bookings', event)
  }
}

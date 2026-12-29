import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common'
import { and, eq, isNull, lt, lte, sql } from 'drizzle-orm'
import { Database } from '../../db/database.module.js'
import { outbox } from '../../db/schema.js'
import { sendWebhook } from './webhook.js'

@Injectable()
export class OutboxWorker implements OnModuleDestroy {
  private readonly logger = new Logger(OutboxWorker.name)
  private timer?: NodeJS.Timeout
  private closing = false

  constructor(private readonly database: Database) {}

  /** SKIP LOCKED позволяет нескольким экземплярам забирать разные события.
   * При сбое после отправки получатель может увидеть тот же eventId повторно.
   */
  async deliver() {
    return this.database.db.transaction(async (tx) => {
      const [event] = await tx
        .select()
        .from(outbox)
        .where(and(isNull(outbox.deliveredAt), lt(outbox.attempts, 5), lte(outbox.nextAttempt, sql`now()`)))
        .orderBy(outbox.nextAttempt)
        .limit(1)
        .for('update', { skipLocked: true })
      if (!event) return false
      const url = process.env.WEBHOOK_URL || 'http://127.0.0.1:3000/api/crm/events'
      const attempts = event.attempts + 1
      try {
        const response = await sendWebhook(url, { eventId: event.id, ...event.payload })
        if (!response.ok) throw new Error('HTTP ' + response.status)
      } catch (error) {
        await tx
          .update(outbox)
          .set({
            attempts,
            error: String(error),
            nextAttempt: new Date(Date.now() + 1000 * 2 ** event.attempts),
          })
          .where(eq(outbox.id, event.id))
        return true
      }
      await tx
        .update(outbox)
        .set({ attempts, deliveredAt: new Date(), error: null })
        .where(eq(outbox.id, event.id))
      return true
    })
  }

  /** Следующий цикл запускается только после завершения текущего, без наложения таймеров. */
  async run() {
    try {
      for (let count = 0; count < 20 && !this.closing; count++) {
        if (!(await this.deliver())) break
      }
    } catch (error) {
      this.logger.error(error)
    } finally {
      if (!this.closing) this.timer = setTimeout(() => this.run(), 1000)
    }
  }

  onModuleDestroy() {
    this.closing = true
    clearTimeout(this.timer)
  }
}

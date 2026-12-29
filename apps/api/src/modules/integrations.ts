import { createHmac, timingSafeEqual } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { incoming, id, type Booking } from '@ipanema/contracts'
import { pool, transaction } from '../db/index.ts'
import { ApiError, requireRow } from '../libs/errors.ts'
import { admin } from './auth.ts'
import { changeStatus } from './bookings.ts'

type Event = { type: string; booking: Booking }
const baseUrl = 'http://127.0.0.1:3000/api'

function sign(body: string) {
  return createHmac('sha256', process.env.WEBHOOK_SECRET!).update(body).digest()
}

async function send(url: string, data: unknown) {
  const body = JSON.stringify(data)
  return fetch(url, {
    method: 'POST', body, signal: AbortSignal.timeout(4000),
    headers: { 'content-type': 'application/json', 'x-signature': sign(body).toString('hex') },
  })
}

function verify(request: FastifyRequest) {
  const signature = request.headers['x-signature']
  const expected = sign(request.body as string)
  if (typeof signature !== 'string' || !/^[0-9a-f]{64}$/.test(signature) ||
      !timingSafeEqual(Buffer.from(signature, 'hex'), expected)) {
    throw new ApiError(401, 'Неверная подпись')
  }
  return JSON.parse(request.body as string)
}

export async function deliver() {
  return transaction(async db => {
    const result = await db.query<{ id: string; payload: Event; attempts: number }>(
      `SELECT id, payload, attempts FROM outbox WHERE delivered_at IS NULL AND attempts < 5
       AND next_attempt <= now() ORDER BY next_attempt LIMIT 1 FOR UPDATE SKIP LOCKED`,
    )
    const event = result.rows[0]
    if (!event) return false
    const url = process.env.WEBHOOK_URL || baseUrl + '/crm/events'
    try {
      const response = await send(url, { eventId: event.id, ...event.payload })
      if (!response.ok) throw new Error('HTTP ' + response.status)
    } catch (error) {
      await db.query(
        `UPDATE outbox SET attempts = attempts + 1, error = $2,
         next_attempt = now() + interval '1 second' * power(2, attempts) WHERE id = $1`,
        [event.id, String(error)],
      )
      return true
    }
    await db.query('UPDATE outbox SET delivered_at = now(), attempts = attempts + 1, error = NULL WHERE id = $1',
      [event.id])
    return true
  })
}

export function integrationRoutes(app: FastifyInstance) {
  app.register(async hooks => {
    hooks.addContentTypeParser('application/json', { parseAs: 'string' }, (_, body, done) => done(null, body))
    hooks.post('/webhooks/bookings', async request => {
      const event = incoming.parse(verify(request))
      return transaction(async db => {
        const saved = await db.query(
          'INSERT INTO inbox VALUES ($1, $2) ON CONFLICT DO NOTHING', [event.eventId, event],
        )
        if (!saved.rowCount) return { duplicate: true }
        const result = await db.query(
          'SELECT status, version FROM bookings WHERE id = $1 AND company_id = $2 FOR UPDATE',
          [event.bookingId, event.companyId],
        )
        const booking = requireRow(result.rows[0])
        if (booking.status === 'cancelled' || booking.version !== event.version || booking.status === event.status) {
          return { ignored: true }
        }
        await changeStatus(db, event.bookingId, event.status)
        return { ok: true }
      })
    })

    if (process.env.DEMO_MODE !== 'true') return
    const failed = new Set<string>()
    hooks.post('/crm/events', async request => {
      const event = verify(request) as Event & { eventId: string }
      const { booking, eventId } = event
      if (process.env.CRM_FAIL_ONCE === 'true' && !failed.has(eventId)) {
        failed.add(eventId)
        throw new ApiError(500, 'Сбой CRM')
      }
      await pool.query(
        `INSERT INTO crm_bookings VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE
         SET version = EXCLUDED.version, payload = EXCLUDED.payload
         WHERE crm_bookings.version < EXCLUDED.version`, [booking.id, booking.version, event],
      )
      return { ok: true }
    })
  })

  if (process.env.DEMO_MODE !== 'true') return
  app.get('/companies/:companyId/events', async request => {
    const companyId = id.parse((request.params as { companyId: string }).companyId)
    await admin(request, companyId)
    const result = await pool.query(
      `SELECT id, payload, attempts, error, delivered_at AS "deliveredAt"
       FROM outbox WHERE payload->'booking'->>'companyId' = $1 ORDER BY next_attempt DESC LIMIT 50`, [companyId],
    )
    return result.rows
  })
  app.post('/crm/status', async (request, reply) => {
    const event = incoming.parse(request.body)
    await admin(request, event.companyId)
    const result = await pool.query(
      `SELECT 1 FROM crm_bookings WHERE id = $1 AND payload->'booking'->>'companyId' = $2`,
      [event.bookingId, event.companyId],
    )
    requireRow(result.rows[0])
    const response = await send(baseUrl + '/webhooks/bookings', event)
    return reply.code(response.status).send(await response.json())
  })
}

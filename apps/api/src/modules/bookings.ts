import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { bookingInput, id, quote, weekday, type Booking, type HallInput, type Slot } from '@ipanema/contracts'
import { pool, transaction, type Db } from '../db/index.ts'
import { ApiError, requireRow } from '../libs/errors.ts'
import { admin, user } from './auth.ts'

const select = `SELECT b.id, b.company_id AS "companyId", c.name AS "companyName",
    b.hall_id AS "hallId", h.settings->>'name' AS "hallName", u.phone, b.status, b.version, b.total, b.parts,
    to_char(b.starts_at AT TIME ZONE 'Europe/Moscow', 'YYYY-MM-DD') AS date,
    (extract(epoch FROM (b.starts_at AT TIME ZONE 'Europe/Moscow')::time) / 60)::int AS start,
    (extract(epoch FROM (b.ends_at - date_trunc('day', b.starts_at, 'Europe/Moscow'))) / 60)::int AS end
  FROM bookings b JOIN companies c ON c.id = b.company_id
  JOIN halls h ON h.id = b.hall_id JOIN users u ON u.id = b.client_id`

export async function listBookings(companyId: string, day: string) {
  const result = await pool.query<Booking>(select + `
    WHERE b.company_id = $1 AND b.status <> 'cancelled'
    AND b.starts_at >= $2::date::timestamp AT TIME ZONE 'Europe/Moscow'
    AND b.starts_at < ($2::date + 1)::timestamp AT TIME ZONE 'Europe/Moscow'`, [companyId, day])
  return result.rows
}

export async function emit(db: Db, bookingId: string, type: 'created' | 'updated' | 'cancelled') {
  const result = await db.query<Booking>(select + ' WHERE b.id = $1', [bookingId])
  const booking = result.rows[0]
  await db.query('INSERT INTO outbox (payload) VALUES ($1)', [{ type: 'booking.' + type, booking }])
  return booking
}

export async function changeStatus(db: Db, bookingId: string, status: 'cancelled' | 'confirmed') {
  await db.query('UPDATE bookings SET status = $1, version = version + 1 WHERE id = $2', [status, bookingId])
  return emit(db, bookingId, status === 'cancelled' ? 'cancelled' : 'updated')
}

async function validateSlot(db: Db, companyId: string, slot: Slot, total: number) {
  const result = await db.query<{ settings: HallInput }>(
    'SELECT settings FROM halls WHERE company_id = $1 AND id = $2 FOR SHARE', [companyId, slot.hallId],
  )
  const { settings } = requireRow(result.rows[0])
  const hours = settings.hours.find(item => item.day === weekday(slot.date))
  if (!hours || slot.start < hours.start || slot.end > hours.end) {
    throw new ApiError(409, 'Время вне расписания зала')
  }
  const midnight = Date.parse(slot.date + 'T00:00:00+03:00')
  const start = new Date(midnight + slot.start * 60000)
  const end = new Date(midnight + slot.end * 60000)
  if (start.getTime() <= Date.now()) throw new ApiError(409, 'Выберите время в будущем')
  const price = quote(settings, slot)
  if (price.total !== total) throw new ApiError(409, 'Цена изменилась. Проверьте новую сумму')
  return [slot.hallId, start, end, total, JSON.stringify(price.parts)]
}

const params = z.object({ companyId: id, bookingId: id })

export function bookingRoutes(app: FastifyInstance) {
  app.get('/bookings', async request => {
    const actor = await user(request)
    const result = await pool.query<Booking>(select + ' WHERE b.client_id = $1 ORDER BY b.starts_at DESC', [actor.id])
    return result.rows
  })

  app.post('/companies/:companyId/bookings', async request => {
    const { companyId } = params.pick({ companyId: true }).parse(request.params)
    const input = bookingInput.parse(request.body)
    const actor = input.clientPhone ? await admin(request, companyId) : await user(request)
    const key = id.parse(request.headers['idempotency-key'])
    const payload = { companyId, ...input }
    return transaction(async db => {
      const saved = await db.query(
        `INSERT INTO requests (user_id, key, payload) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, key) DO UPDATE SET key = EXCLUDED.key
         RETURNING response, payload = $3 AS matches`, [actor.id, key, payload],
      )
      if (!saved.rows[0].matches) throw new ApiError(409, 'Ключ уже использован для другой заявки')
      if (saved.rows[0].response) return saved.rows[0].response
      const values = await validateSlot(db, companyId, input.slot, input.total)
      let clientId = actor.id
      if (input.clientPhone) {
        const client = await db.query(
          'INSERT INTO users (phone) VALUES ($1) ON CONFLICT (phone) DO UPDATE SET phone = $1 RETURNING id',
          [input.clientPhone],
        )
        clientId = client.rows[0].id
      }
      const result = await db.query(
        `INSERT INTO bookings (hall_id, starts_at, ends_at, total, parts, company_id, client_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`, [...values, companyId, clientId],
      )
      const booking = await emit(db, result.rows[0].id, 'created')
      await db.query('UPDATE requests SET response = $3 WHERE user_id = $1 AND key = $2', [actor.id, key, booking])
      return booking
    })
  })

  app.patch('/companies/:companyId/bookings/:bookingId', async request => {
    const { companyId, bookingId } = params.parse(request.params)
    await admin(request, companyId)
    const { slot, total, version } = bookingInput.extend({ version: z.number().int() }).parse(request.body)
    return transaction(async db => {
      const values = await validateSlot(db, companyId, slot, total)
      const result = await db.query(
        `UPDATE bookings SET hall_id = $1, starts_at = $2, ends_at = $3, total = $4, parts = $5, version = version + 1
         WHERE company_id = $6 AND id = $7 AND version = $8 AND status <> 'cancelled' AND starts_at > now()`,
        [...values, companyId, bookingId, version],
      )
      if (!result.rowCount) throw new ApiError(409, 'Бронь изменилась или уже началась')
      return emit(db, bookingId, 'updated')
    })
  })

  app.delete('/companies/:companyId/bookings/:bookingId', async request => {
    const { companyId, bookingId } = params.parse(request.params)
    const actor = await user(request)
    return transaction(async db => {
      const result = await db.query(
        `SELECT status, starts_at > now() AS future FROM bookings WHERE company_id = $1 AND id = $2
         AND (client_id = $3 OR EXISTS (SELECT 1 FROM memberships WHERE user_id = $3 AND company_id = $1))
         FOR UPDATE`, [companyId, bookingId, actor.id],
      )
      const booking = requireRow(result.rows[0])
      if (booking.status === 'cancelled') return { ok: true }
      if (!booking.future) throw new ApiError(409, 'Бронирование уже началось')
      await changeStatus(db, bookingId, 'cancelled')
      return { ok: true }
    })
  })
}

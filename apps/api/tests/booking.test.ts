import { afterAll, beforeAll, expect, test } from 'vitest'
import { createHmac } from 'node:crypto'
import { createApp } from '../app.js'
import { Database } from '../db/database.module.js'

const app = await createApp()
const post = (url: string, payload: object, cookie = '', key = crypto.randomUUID()) =>
  app.inject({ method: 'POST', url: '/api' + url, payload, headers: { cookie, 'idempotency-key': key } })

async function login() {
  const phone = '7900' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0')
  const result = await post('/auth', { phone, code: '0000' })
  return result.headers['set-cookie']!.toString().split(';')[0]
}

beforeAll(async () => {
  if (process.env.DATABASE_URL) await app.get(Database).migrate()
  await app.init()
})

afterAll(async () => {
  await app.close()
})

test.skipIf(!process.env.DATABASE_URL)('Гонка, повтор заявки, изоляция, перенос и отмена через webhook', async () => {
  const admin = await login()
  const client = await login()
  const other = await login()
  const company = (await post('/companies', { name: 'Тест' }, admin)).json()
  const path = '/companies/' + company.id
  const hall = (await post(path + '/halls', {
    name: 'Зал', price: 1000, rates: [],
    hours: [1, 2, 3, 4, 5, 6, 7].map(day => ({ day, start: 540, end: 1320 })),
  }, admin)).json()
  const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const slot = { hallId: hall.id, date, start: 600, end: 660 }
  const input = { slot, total: 100000 }
  const keys = [crypto.randomUUID(), crypto.randomUUID()]
  const url = path + '/bookings'
  const results = await Promise.all([post(url, input, client, keys[0]), post(url, input, other, keys[1])])
  expect(results.map(r => r.statusCode).sort()).toEqual([200, 409])
  const winner = results[0].statusCode === 200 ? client : other
  const loser = winner === client ? other : client
  const booking = results.find(r => r.statusCode === 200)!.json()
  const key = keys[winner === client ? 0 : 1]
  expect((await post(url, input, winner, key)).json()).toEqual(booking)
  expect((await post(url, { ...input, total: 1 }, winner, key)).statusCode).toBe(409)
  const adjacent = { ...input, slot: { ...slot, start: 660, end: 720 } }
  const second = await post(url, adjacent, loser)
  expect(second.statusCode).toBe(200)
  const item = '/api' + url + '/' + booking.id
  expect((await app.inject({ method: 'DELETE', url: item, headers: { cookie: loser } })).statusCode).toBe(404)
  expect((await app.inject({
    method: 'PATCH', url: item, payload: { ...adjacent, version: 1 }, headers: { cookie: admin },
  })).statusCode).toBe(409)
  const calendar = '/api' + path + '/calendar?day=' + date
  expect((await app.inject({ url: calendar, headers: { cookie: loser } })).statusCode).toBe(403)
  const publicView = await app.inject({ url: '/api/public/' + company.slug + '?day=' + date })
  expect(publicView.json().bookings).toEqual([])
  expect(publicView.json().busy).toHaveLength(2)
  const event = { eventId: crypto.randomUUID(), companyId: company.id, bookingId: booking.id, version: 1, status: 'cancelled' }
  const signature = createHmac('sha256', process.env.WEBHOOK_SECRET!).update(JSON.stringify(event)).digest('hex')
  const invalid = await app.inject({
    method: 'POST', url: '/api/webhooks/bookings', payload: { ...event, version: 2 },
    headers: { 'x-signature': signature },
  })
  expect(invalid.statusCode).toBe(401)
  const hook = () => app.inject({
    method: 'POST', url: '/api/webhooks/bookings', payload: event, headers: { 'x-signature': signature },
  })
  expect((await hook()).json()).toEqual({ ok: true })
  expect((await hook()).json()).toEqual({ duplicate: true })
  expect((await post(url, input, loser)).statusCode).toBe(200)
  const list = await app.inject({ url: '/api/bookings', headers: { cookie: winner } })
  expect(list.json()[0].status).toBe('cancelled')
  expect(list.json()[0].version).toBe(2)
})

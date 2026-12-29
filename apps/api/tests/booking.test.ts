import { afterAll, beforeAll, expect, test } from 'vitest'
import { createHmac } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { companies } from '../db/schema.js'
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

test.skipIf(!process.env.DATABASE_URL)(
  'Гонка, повтор заявки, изоляция, перенос и отмена через webhook',
  async () => {
    const admin = await login()
    const client = await login()
    const other = await login()
    const company = (await post('/companies', { name: 'Тест' }, admin)).json()
    const path = '/companies/' + company.id
    const hall = (
      await post(
        path + '/halls',
        {
          name: 'Зал',
          price: 1000,
          rates: [],
          hours: [1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, start: 540, end: 1320 })),
        },
        admin,
      )
    ).json()
    const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    const slot = { hallId: hall.id, date, start: 600, end: 660 }
    const input = { slot, total: 100000 }
    const keys = [crypto.randomUUID(), crypto.randomUUID()]
    const url = path + '/bookings'
    const results = await Promise.all([post(url, input, client, keys[0]), post(url, input, other, keys[1])])
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409])
    const winner = results[0].statusCode === 200 ? client : other
    const loser = winner === client ? other : client
    const booking = results.find((r) => r.statusCode === 200)!.json()
    const key = keys[winner === client ? 0 : 1]
    expect((await post(url, input, winner, key)).json()).toEqual(booking)
    expect((await post(url, { ...input, total: 1 }, winner, key)).statusCode).toBe(409)
    const adjacent = { ...input, slot: { ...slot, start: 660, end: 720 } }
    const second = await post(url, adjacent, loser)
    expect(second.statusCode).toBe(200)
    const item = '/api' + url + '/' + booking.id
    expect((await app.inject({ method: 'DELETE', url: item, headers: { cookie: loser } })).statusCode).toBe(
      404,
    )
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: item,
          payload: { ...adjacent, version: 1 },
          headers: { cookie: admin },
        })
      ).statusCode,
    ).toBe(409)
    const calendar = '/api' + path + '/calendar?day=' + date
    expect((await app.inject({ url: calendar, headers: { cookie: loser } })).statusCode).toBe(403)
    const publicView = await app.inject({ url: '/api/public/' + company.slug + '?day=' + date })
    expect(publicView.json().bookings).toEqual([])
    expect(publicView.json().busy).toHaveLength(2)
    const secondUrl = '/api' + url + '/' + second.json().id
    const moved = await app.inject({
      method: 'PATCH',
      url: secondUrl,
      payload: { ...input, slot: { ...slot, start: 720, end: 780 }, version: 1 },
      headers: { cookie: admin },
    })
    expect(moved.json()).toMatchObject({ status: 'pending', version: 2 })
    const confirm = (cookie: string, version: number, bookingUrl = secondUrl) =>
      app.inject({ method: 'PATCH', url: bookingUrl + '/confirm', payload: { version }, headers: { cookie } })
    expect((await confirm(loser, 2)).statusCode).toBe(403)
    expect((await confirm(admin, 1)).statusCode).toBe(409)
    const confirmed = await confirm(admin, 2)
    expect(confirmed.json()).toMatchObject({ status: 'confirmed', version: 3 })
    expect((await confirm(admin, 2)).json()).toEqual(confirmed.json())
    const event = {
      eventId: crypto.randomUUID(),
      companyId: company.id,
      bookingId: booking.id,
      version: 1,
      status: 'cancelled',
    }
    const signature = createHmac('sha256', process.env.WEBHOOK_SECRET!)
      .update(JSON.stringify(event))
      .digest('hex')
    const invalid = await app.inject({
      method: 'POST',
      url: '/api/webhooks/bookings',
      payload: { ...event, version: 2 },
      headers: { 'x-signature': signature },
    })
    expect(invalid.statusCode).toBe(401)
    const hook = () =>
      app.inject({
        method: 'POST',
        url: '/api/webhooks/bookings',
        payload: event,
        headers: { 'x-signature': signature },
      })
    expect((await hook()).json()).toEqual({ ok: true })
    expect((await hook()).json()).toEqual({ duplicate: true })
    expect((await post(url, input, loser)).statusCode).toBe(200)
    const list = await app.inject({ url: '/api/bookings', headers: { cookie: winner } })
    expect(list.json()[0].status).toBe('cancelled')
    expect(list.json()[0].version).toBe(2)
    expect((await confirm(admin, 2, item)).statusCode).toBe(409)
  },
)

test.skipIf(!process.env.DATABASE_URL)(
  'Уникальные адреса одноимённых компаний и старые публичные ссылки',
  async () => {
    const owner = await login()
    const name = 'Студия Ритма ' + crypto.randomUUID().slice(0, 8)
    const result = await Promise.all([
      post('/companies', { name }, owner),
      post('/companies', { name }, owner),
    ])
    const list = result.map((response) => response.json())
    const base = 'studiya-ritma-' + name.slice(-8)
    expect(list.map((item) => item.slug).sort()).toEqual([base, base + '-2'])
    const [old] = await app.get(Database).db.select().from(companies).where(eq(companies.id, list[0].id))
    for (const slug of [list[0].slug, old.legacySlug]) {
      const response = await app.inject({ url: '/api/public/' + slug + '?day=2026-01-01' })
      expect(response.json().company).toEqual(list[0])
    }
  },
)

test.skipIf(!process.env.DATABASE_URL)('Локации, скидки, атомарность серии, оплата и аналитика', async () => {
  const owner = await login()
  const client = await login()
  const company = (await post('/companies', { name: 'Студия' }, owner)).json()
  const other = (await post('/companies', { name: 'Другая студия' }, owner)).json()
  const path = '/companies/' + company.id
  const place = (await post(path + '/locations', { name: 'Центр', address: 'Невский' }, owner)).json()
  const settings = {
    name: 'Зал',
    locationId: place.id,
    price: 1000,
    rates: [],
    hours: [1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, start: 540, end: 1140 })),
  }
  expect((await post('/companies/' + other.id + '/halls', settings, owner)).statusCode).toBe(400)
  const hall = (await post(path + '/halls', settings, owner)).json()
  expect(hall.locationId).toBe(place.id)
  const promo = (await post(path + '/promos', { code: 'demo20', percent: 20, active: true }, owner)).json()
  expect(promo.code).toBe('DEMO20')
  const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const next = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10)
  const slot = { hallId: hall.id, date, start: 600, end: 660 }
  const url = path + '/bookings'
  const input = { slot, total: 80000, promoCode: 'demo20', occurrences: 3 }
  expect((await post(url, { slot, total: 50000, discountPercent: 50 }, client)).statusCode).toBe(403)
  expect((await post(url, { ...input, total: 1 }, client)).statusCode).toBe(409)
  const conflict = (await post(url, { slot: { ...slot, date: next }, total: 100000 }, owner)).json()
  expect((await post(url, input, client)).statusCode).toBe(409)
  const list = () => app.inject({ url: '/api/bookings', headers: { cookie: client } })
  expect((await list()).json()).toHaveLength(0)
  await app.inject({ method: 'DELETE', url: '/api' + url + '/' + conflict.id, headers: { cookie: owner } })
  const key = crypto.randomUUID()
  const booking = (await post(url, input, client, key)).json()
  expect(booking.discount.amount).toBe(20000)
  expect((await post(url, input, client, key)).json()).toEqual(booking)
  expect((await list()).json()).toHaveLength(3)
  const item = '/api' + url + '/' + booking.id
  const pay = (cookie: string, payment: string, version: number) =>
    app.inject({
      method: 'PATCH',
      url: item + '/payment',
      headers: { cookie },
      payload: { payment, version },
    })
  expect((await pay(client, 'paid', 1)).statusCode).toBe(403)
  expect((await pay(owner, 'paid', 1)).json().payment).toBe('paid')
  const report = async () =>
    (
      await app.inject({
        url: '/api' + path + '/analytics?from=' + date + '&to=' + date,
        headers: { cookie: owner },
      })
    ).json()[0]
  expect(await report()).toMatchObject({ revenue: 80000, count: 1, bookedMinutes: 60, capacityMinutes: 600 })
  await app.inject({ method: 'DELETE', url: item + '?series=true', headers: { cookie: client } })
  expect((await list()).json().every((visit: { status: string }) => visit.status === 'cancelled')).toBe(true)
  expect((await pay(owner, 'refunded', 3)).json().payment).toBe('refunded')
  expect(await report()).toMatchObject({ revenue: 0, count: 0, bookedMinutes: 0 })
})

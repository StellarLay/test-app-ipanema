import { readFile } from 'node:fs/promises'
import { quote, weekday, type HallInput } from '@ipanema/contracts'
import { changeStatus, emit } from '../modules/bookings.ts'
import { transaction, type Db } from './index.ts'

type DemoHall = { id: string; company_id: string; settings: HallInput }
type Example = {
  hall: number
  start: number
  duration: number
  client: number
  status?: 'confirmed' | 'cancelled'
}

const schedule: Example[] = [
  { hall: 1, start: 600, duration: 90, client: 3, status: 'confirmed' },
  { hall: 1, start: 780, duration: 120, client: 2 },
  { hall: 1, start: 1080, duration: 90, client: 4, status: 'confirmed' },
  { hall: 2, start: 630, duration: 120, client: 5 },
  { hall: 2, start: 900, duration: 90, client: 6, status: 'confirmed' },
  { hall: 2, start: 1170, duration: 120, client: 7 },
  { hall: 3, start: 720, duration: 90, client: 8, status: 'confirmed' },
  { hall: 3, start: 990, duration: 60, client: 9 },
  { hall: 4, start: 540, duration: 120, client: 6, status: 'confirmed' },
  { hall: 4, start: 840, duration: 90, client: 10 },
  { hall: 5, start: 660, duration: 120, client: 8 },
  { hall: 5, start: 960, duration: 120, client: 3, status: 'confirmed' },
  { hall: 6, start: 750, duration: 60, client: 5, status: 'confirmed' },
  { hall: 6, start: 1140, duration: 120, client: 9 },
]

async function addBooking(db: Db, hall: DemoHall, date: string, example: Example) {
  const { start, duration, status, client } = example
  const end = start + duration
  const hours = hall.settings.hours.find(item => item.day === weekday(date))
  if (!hours || start < hours.start || end > hours.end) return
  const price = quote(hall.settings, { hallId: hall.id, date, start, end })
  const midnight = Date.parse(date + 'T00:00:00+03:00')
  const result = await db.query<{ id: string }>(
    `INSERT INTO bookings (company_id, hall_id, client_id, starts_at, ends_at, total, parts)
     SELECT $1, $2, id, $3, $4, $5, $6 FROM users WHERE phone = $7
     ON CONFLICT DO NOTHING RETURNING id`,
    [hall.company_id, hall.id, new Date(midnight + start * 60000), new Date(midnight + end * 60000),
      price.total, JSON.stringify(price.parts), '+790000000' + String(client).padStart(2, '0')],
  )
  const booking = result.rows[0]
  if (!booking) return
  await emit(db, booking.id, 'created')
  if (status) await changeStatus(db, booking.id, status)
}

export async function seedDemo() {
  await transaction(async db => {
    await db.query('SELECT pg_advisory_xact_lock(2)')
    await db.query(await readFile(new URL('../../db/demo.sql', import.meta.url), 'utf8'))
    await db.query('CREATE TABLE IF NOT EXISTS demo_days (day date PRIMARY KEY)')
    const halls = await db.query<DemoHall>(
      `SELECT id, company_id, settings FROM halls
       WHERE id::text LIKE '20000000-0000-4000-8000-%' ORDER BY id`,
    )
    const byId = new Map(halls.rows.map(row => [row.id, row]))
    const today = Date.now() + 3 * 3600000
    for (const offset of [-1, 0, 1, 2]) {
      const date = new Date(today + offset * 86400000).toISOString().slice(0, 10)
      const marker = await db.query('INSERT INTO demo_days VALUES ($1) ON CONFLICT DO NOTHING', [date])
      if (!marker.rowCount) continue
      const examples: Example[] = offset === -1
        ? [{ hall: 1, start: 780, duration: 90, client: 2, status: 'cancelled' }]
        : schedule
      for (const company of [1, 2]) {
        for (const example of examples) {
          const hall = byId.get('20000000-0000-4000-8000-' + company + String(example.hall).padStart(11, '0'))
          if (!hall || (company === 2 && example.hall > 3)) continue
          // Keep the advertised tariff example available tomorrow.
          if (offset === 1 && example.hall === 1 && example.start === 1080) continue
          if (offset === 2 && example.hall === 1 && example.start === 1080) {
            await addBooking(db, hall, date, { ...example, start: 1050, duration: 120 })
            continue
          }
          if (offset > 0 && example.hall === 1 && example.start === 780 && company === 2) {
            await addBooking(db, hall, date, { ...example, start: 900, status: 'confirmed' })
          } else {
            await addBooking(db, hall, date, example)
          }
        }
      }
    }
  })
}

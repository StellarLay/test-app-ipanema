import { readFile } from 'node:fs/promises'
import { quote, weekday, type HallInput } from '@ipanema/contracts'
import { eq, like, sql } from 'drizzle-orm'
import { pgTable, date } from 'drizzle-orm/pg-core'
import { BookingRepository, midnight } from '../modules/bookings/booking.repository.js'
import { Database, type Transaction } from './database.module.js'
import { bookings, halls, users } from './schema.js'

const demoDays = pgTable('demo_days', { day: date('day').primaryKey() })
type DemoHall = { id: string; companyId: string; settings: HallInput }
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

async function addBooking(
  tx: Transaction,
  repository: BookingRepository,
  hall: DemoHall,
  date: string,
  example: Example,
) {
  const { start, duration, status, client } = example
  const end = start + duration
  const hours = hall.settings.hours.find((item) => item.day === weekday(date))
  if (!hours || start < hours.start || end > hours.end) return
  const price = quote(hall.settings, { hallId: hall.id, date, start, end })
  const origin = midnight(date)
  const phone = '+790000000' + String(client).padStart(2, '0')
  const [user] = await tx.select().from(users).where(eq(users.phone, phone))
  const [booking] = await tx
    .insert(bookings)
    .values({
      companyId: hall.companyId,
      hallId: hall.id,
      clientId: user.id,
      payment: status === 'confirmed' ? 'paid' : 'unpaid',
      startsAt: new Date(origin + start * 60000),
      endsAt: new Date(origin + end * 60000),
      ...price,
    })
    .onConflictDoNothing()
    .returning()
  if (!booking) return
  await repository.publish(tx, booking.id, 'booking.created')
  if (status) await repository.changeStatus(tx, booking.id, status)
}

/** Заполняем каждый день только один раз, чтобы повторный запуск не восстановил отменённые брони. */
export async function seedDemo(database: Database, repository: BookingRepository) {
  await database.db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(2)`)
    const fixtures = await readFile(new URL('../../db/demo.sql', import.meta.url), 'utf8')
    await tx.execute(sql.raw(fixtures))
    await tx.execute(sql`CREATE TABLE IF NOT EXISTS demo_days (day date PRIMARY KEY)`)
    const rows = await tx
      .select()
      .from(halls)
      .where(like(sql`${halls.id}::text`, '20000000-0000-4000-8000-%'))
    const byId = new Map(rows.map((row) => [row.id, row]))
    const today = Date.now() + 3 * 3600000
    for (const offset of [-1, 0, 1, 2]) {
      const date = new Date(today + offset * 86400000).toISOString().slice(0, 10)
      const [marker] = await tx.insert(demoDays).values({ day: date }).onConflictDoNothing().returning()
      if (!marker) continue
      const examples: Example[] =
        offset === -1 ? [{ hall: 1, start: 780, duration: 90, client: 2, status: 'cancelled' }] : schedule
      for (const company of [1, 2]) {
        for (const example of examples) {
          const hall = byId.get('20000000-0000-4000-8000-' + company + String(example.hall).padStart(11, '0'))
          if (!hall || (company === 2 && example.hall > 3)) continue
          // Keep the advertised tariff example available tomorrow.
          if (offset === 1 && example.hall === 1 && example.start === 1080) continue
          if (offset === 2 && example.hall === 1 && example.start === 1080) {
            await addBooking(tx, repository, hall, date, { ...example, start: 1050, duration: 120 })
            continue
          }
          if (offset > 0 && example.hall === 1 && example.start === 780 && company === 2) {
            await addBooking(tx, repository, hall, date, { ...example, start: 900, status: 'confirmed' })
          } else {
            await addBooking(tx, repository, hall, date, example)
          }
        }
      }
    }
  })
}

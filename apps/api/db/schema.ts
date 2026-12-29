import { boolean, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { Booking, BookingEvent, HallInput, Incoming, Quote } from '@ipanema/contracts'

const instant = (name: string) => timestamp(name, { withTimezone: true })
const identifier = () => uuid('id').primaryKey().defaultRandom()

export const users = pgTable('users', {
  id: identifier(),
  phone: text('phone').notNull(),
})

export const sessions = pgTable('sessions', {
  token: uuid('token').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  expiresAt: instant('expires_at').notNull().defaultNow(),
})

export const companies = pgTable('companies', {
  id: identifier(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  legacySlug: uuid('legacy_slug').notNull().defaultRandom(),
})

export const memberships = pgTable('memberships', {
  userId: uuid('user_id').notNull(),
  companyId: uuid('company_id').notNull(),
})

export const locations = pgTable('locations', {
  id: identifier(),
  companyId: uuid('company_id').notNull(),
  name: text('name').notNull(),
  address: text('address').notNull().default(''),
})

export const promos = pgTable('promos', {
  id: identifier(),
  companyId: uuid('company_id').notNull(),
  code: text('code').notNull(),
  percent: integer('percent').notNull(),
  active: boolean('active').notNull().default(true),
})

export const halls = pgTable('halls', {
  id: identifier(),
  companyId: uuid('company_id').notNull(),
  locationId: uuid('location_id').notNull(),
  settings: jsonb('settings').$type<HallInput>().notNull(),
})

export const bookings = pgTable('bookings', {
  id: identifier(),
  companyId: uuid('company_id').notNull(),
  hallId: uuid('hall_id').notNull(),
  clientId: uuid('client_id').notNull(),
  startsAt: instant('starts_at').notNull(),
  endsAt: instant('ends_at').notNull(),
  status: text('status').$type<Booking['status']>().notNull().default('pending'),
  total: integer('total').notNull(),
  parts: jsonb('parts').$type<Quote['parts']>().notNull(),
  discount: jsonb('discount').$type<Quote['discount']>(),
  seriesId: uuid('series_id'),
  seriesSize: integer('series_size').notNull().default(1),
  payment: text('payment').$type<'unpaid' | 'paid' | 'refunded'>().notNull().default('unpaid'),
  version: integer('version').notNull().default(1),
})

export const requests = pgTable('requests', {
  userId: uuid('user_id').notNull(),
  key: uuid('key').notNull(),
  payload: jsonb('payload').notNull(),
  response: jsonb('response').$type<Booking>(),
})

export const outbox = pgTable('outbox', {
  id: identifier(),
  payload: jsonb('payload').$type<BookingEvent>().notNull(),
  attempts: integer('attempts').notNull().default(0),
  nextAttempt: instant('next_attempt').notNull().defaultNow(),
  deliveredAt: instant('delivered_at'),
  error: text('error'),
})

export const inbox = pgTable('inbox', {
  id: uuid('id').primaryKey(),
  payload: jsonb('payload').$type<Incoming>().notNull(),
})

export const crmBookings = pgTable('crm_bookings', {
  id: uuid('id').primaryKey(),
  version: integer('version').notNull(),
  payload: jsonb('payload').$type<BookingEvent & { eventId: string }>().notNull(),
})

import { z } from 'zod'
import type { SchemaObject } from '@nestjs/swagger'
import {
  booking,
  bookingEvent,
  bookingInput,
  companyInput,
  hallInput,
  id,
  incoming,
  locationInput,
  login,
  payment,
  promoInput,
  slot,
} from '@ipanema/contracts'

const company = companyInput.extend({ id, slug: id })
const location = locationInput.extend({ id, companyId: id })
const promo = promoInput.extend({ id, companyId: id })
const hall = hallInput.safeExtend({ id, locationId: id })
const calendar = z.object({
  company,
  locations: z.array(location),
  halls: z.array(hall),
  busy: z.array(slot.safeExtend({ id })),
  bookings: z.array(booking),
})

export const schemas = {
  Login: login,
  User: z.object({ phone: z.string() }),
  Session: z.object({ phone: z.string(), companies: z.array(company) }).nullable(),
  CompanyInput: companyInput,
  Company: company,
  HallInput: hallInput,
  Hall: hall,
  Calendar: calendar,
  PublicCalendar: calendar.extend({ bookings: z.array(booking).max(0) }),
  LocationInput: locationInput,
  Location: location,
  PromoInput: promoInput,
  Promo: promo,
  Discount: promo.pick({ code: true, percent: true }),
  BookingInput: bookingInput,
  ConfirmInput: z.object({ version: z.int().positive() }),
  MoveInput: bookingInput.pick({ slot: true, total: true }).extend({ version: z.int().positive() }),
  PaymentInput: z.object({ payment, version: z.int().positive() }),
  Booking: booking,
  Analytics: z.object({
    hallId: id,
    name: z.string(),
    locationId: id,
    capacityMinutes: z.int(),
    bookedMinutes: z.int(),
    count: z.int(),
    revenue: z.int(),
    outstanding: z.int(),
  }),
  IncomingEvent: incoming,
  OutgoingEvent: bookingEvent.extend({ eventId: id }),
  Delivery: z.object({
    id,
    payload: bookingEvent,
    attempts: z.int(),
    nextAttempt: z.iso.datetime(),
    deliveredAt: z.iso.datetime().nullable(),
    error: z.string().nullable(),
  }),
  WebhookResult: z.union([
    z.object({ ok: z.literal(true) }),
    z.object({ duplicate: z.literal(true) }),
    z.object({ ignored: z.literal(true) }),
  ]),
  Demo: z.object({ enabled: z.boolean() }),
  Success: z.object({ ok: z.literal(true) }),
  Error: z.object({ message: z.string() }),
}

export type SchemaName = keyof typeof schemas

/** Схемы JSON описывают данные до преобразований Zod, включая ввод телефона с маской. */
export function openApiSchemas() {
  return Object.fromEntries(
    Object.entries(schemas).map(([name, schema]) => [
      name,
      z.toJSONSchema(schema, { io: 'input', target: 'draft-2020-12', unrepresentable: 'any' }),
    ]),
  ) as Record<string, SchemaObject>
}

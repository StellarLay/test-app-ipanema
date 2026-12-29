import { z } from 'zod'

export const id = z.uuid()
export const date = z.iso.date()
export const phone = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .pipe(z.string().regex(/^[78]\d{10}$/, 'Введите российский номер телефона'))
  .transform((value) => '+7' + value.slice(1))

export const login = z.object({ phone, code: z.string().regex(/^0000$/, 'Введите код 0000') })
export const companyInput = z.object({ name: z.string().trim().min(1).max(100) })
export const companySlug = z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
export const company = companyInput.extend({ id, slug: companySlug })
export type Company = z.infer<typeof company>
export type Session = { phone: string; companies: Company[] }

export const locationInput = companyInput.extend({ address: z.string().trim().max(200) })
export type Location = z.infer<typeof locationInput> & { id: string }
export const percent = z.number().int().min(1).max(100)
export const promoCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{2,24}$/, 'Введите промокод')
export const promoInput = z.object({ code: promoCode, percent, active: z.boolean() })
export type Promo = z.infer<typeof promoInput> & { id: string }
export const payment = z.enum(['unpaid', 'paid', 'refunded'])
export type Payment = z.infer<typeof payment>
export const paymentLabels: Record<Payment, string> = {
  unpaid: 'Не оплачено',
  paid: 'Оплачено',
  refunded: 'Возврат',
}
export type HallStats = {
  hallId: string
  name: string
  locationId: string
  bookedMinutes: number
  capacityMinutes: number
  revenue: number
  outstanding: number
  count: number
}

const minute = z.number().int().min(0).max(1440).multipleOf(30)
const price = z.number().int().min(1).max(1000000)
const weekdays = z.array(z.number().int().min(1).max(7)).min(1).max(7)
const interval = z.object({ start: minute, end: minute })
const rate = interval.extend({ days: weekdays, minDuration: minute.min(30), price })

export const hallInput = z
  .object({
    name: z.string().trim().min(1).max(80),
    locationId: id.optional(),
    price,
    hours: z
      .array(interval.extend({ day: z.number().int().min(1).max(7) }))
      .min(1)
      .max(7),
    rates: z.array(rate).max(50),
  })
  .superRefine((hall, ctx) => {
    const invalid = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (new Set(hall.hours.map((hour) => hour.day)).size !== hall.hours.length) {
      invalid('Укажите один интервал на каждый рабочий день')
    }
    if ([...hall.hours, ...hall.rates].some((item) => item.start >= item.end)) {
      invalid('Конец интервала должен быть позже начала')
    }
    const ambiguous = hall.rates.some((a, index) =>
      hall.rates
        .slice(index + 1)
        .some(
          (b) =>
            a.minDuration === b.minDuration &&
            a.start < b.end &&
            b.start < a.end &&
            a.days.some((day) => b.days.includes(day)),
        ),
    )
    if (ambiguous) invalid('Тарифы с одинаковой длительностью пересекаются')
  })

export type HallInput = z.infer<typeof hallInput>
export type Hall = HallInput & { id: string; locationId: string }
export const slot = interval.extend({ hallId: id, date }).refine((value) => value.end > value.start, {
  message: 'Выберите время окончания позже начала',
})
export type Slot = z.infer<typeof slot>
export const bookingInput = z.object({
  slot,
  total: z.number().int().nonnegative(),
  clientPhone: phone.optional(),
  promoCode: promoCode.optional(),
  discountPercent: percent.optional(),
  occurrences: z.number().int().min(1).max(12).optional(),
})
export type BookingInput = z.infer<typeof bookingInput>
export type Discount = { percent: number; code?: string }
const quoteSchema = z.object({
  total: z.number().int().nonnegative(),
  discount: z
    .object({ percent, code: promoCode.optional(), amount: z.number().int().nonnegative() })
    .nullish(),
  parts: z.array(interval.extend({ price, amount: z.number().int().positive() })),
})
export type Quote = z.infer<typeof quoteSchema>
export const booking = slot.extend({
  ...quoteSchema.shape,
  id,
  companyId: id,
  companyName: z.string(),
  hallName: z.string(),
  phone,
  status: z.enum(['pending', 'confirmed', 'cancelled']),
  version: z.number().int().positive(),
  payment: payment.optional(),
  seriesId: id.nullish(),
  seriesSize: z.number().int().optional(),
  locationName: z.string().optional(),
})
export type Booking = z.infer<typeof booking>
export const bookingEvent = z.object({
  type: z.enum(['booking.created', 'booking.updated', 'booking.cancelled']),
  booking,
})
export type BookingEvent = z.infer<typeof bookingEvent>
export type Calendar = {
  company: Company
  locations: Location[]
  halls: Hall[]
  busy: (Slot & { id: string })[]
  bookings: Booking[]
}
export const incoming = z.object({
  eventId: id,
  bookingId: id,
  companyId: id,
  version: z.number().int().positive(),
  status: z.enum(['confirmed', 'cancelled']),
})
export type Incoming = z.infer<typeof incoming>
export const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
export const weekday = (day: string) => new Date(day).getUTCDay() || 7
export const time = (minutes: number) =>
  [Math.floor(minutes / 60), minutes % 60].map((value) => String(value).padStart(2, '0')).join(':')

/**
 * Считает аренду по получасовым отрезкам. Порог длительности относится ко всей
 * брони, а ставка выбирается отдельно для каждого отрезка. Суммы — в копейках.
 */
export function quote(hall: HallInput, slot: Slot, discount?: Discount | null): Quote {
  const day = weekday(slot.date)
  const duration = slot.end - slot.start
  const rates = hall.rates
    .filter((rate) => rate.days.includes(day) && rate.minDuration <= duration)
    .sort((a, b) => b.minDuration - a.minDuration)
  const parts: Quote['parts'] = []
  for (let start = slot.start; start < slot.end; start += 30) {
    const price = rates.find((rate) => rate.start <= start && start < rate.end)?.price ?? hall.price
    const previous = parts.at(-1)
    if (previous?.price === price) {
      previous.end += 30
      previous.amount += price * 50
    } else {
      parts.push({ start, end: start + 30, price, amount: price * 50 })
    }
  }
  const subtotal = parts.reduce((sum, part) => sum + part.amount, 0)
  if (!discount) return { parts, total: subtotal }
  const amount = Math.round((subtotal * discount.percent) / 100)
  return { parts, discount: { ...discount, amount }, total: subtotal - amount }
}

/** Количество включает выбранную дату. Все встречи приходятся на тот же день недели. */
export function weeklyDates(day: string, count: number) {
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.parse(day) + index * 7 * 86400000).toISOString().slice(0, 10),
  )
}

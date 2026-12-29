import type { Booking, BookingInput, Discount, Payment, Slot } from '@ipanema/contracts'
import { api } from '../../../libs/api'

export const createBooking = (companyId: string, input: BookingInput, key: string) => {
  return api<Booking>('/companies/' + companyId + '/bookings', 'POST', input, key)
}

export const moveBooking = (booking: Booking, slot: Slot, total: number) => {
  return api<Booking>('/companies/' + booking.companyId + '/bookings/' + booking.id, 'PATCH', {
    slot,
    total,
    version: booking.version,
  })
}

export const confirmBooking = (booking: Booking) => {
  return api<Booking>('/companies/' + booking.companyId + '/bookings/' + booking.id + '/confirm', 'PATCH', {
    version: booking.version,
  })
}

export const cancelBooking = (booking: Booking, series: boolean) => {
  const suffix = series ? '?series=true' : ''
  return api('/companies/' + booking.companyId + '/bookings/' + booking.id + suffix, 'DELETE')
}

export const getPromo = (companyId: string, code: string) => {
  return api<Discount>('/companies/' + companyId + '/promos/' + encodeURIComponent(code))
}

export const changePayment = (booking: Booking, payment: Payment) => {
  return api<Booking>('/companies/' + booking.companyId + '/bookings/' + booking.id + '/payment', 'PATCH', {
    payment,
    version: booking.version,
  })
}

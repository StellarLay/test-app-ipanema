import type { Booking, Slot } from '@ipanema/contracts'
import { api } from '../../../libs/api'

export function createBooking(
  companyId: string,
  input: { slot: Slot; total: number; clientPhone?: string },
  key: string,
) {
  return api<Booking>('/companies/' + companyId + '/bookings', 'POST', input, key)
}

export function moveBooking(booking: Booking, slot: Slot, total: number) {
  return api<Booking>('/companies/' + booking.companyId + '/bookings/' + booking.id, 'PATCH', {
    slot,
    total,
    version: booking.version,
  })
}

export function cancelBooking(booking: Booking) {
  return api('/companies/' + booking.companyId + '/bookings/' + booking.id, 'DELETE')
}

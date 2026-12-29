import type { Booking, Incoming } from '@ipanema/contracts'
import { api } from '../../../../libs/api'

export const eventsKey = (companyId: string) => '/companies/' + companyId + '/events'

export const sendStatus = (booking: Booking, status: Incoming['status']) => {
  return api('/crm/status', 'POST', {
    eventId: crypto.randomUUID(),
    companyId: booking.companyId,
    bookingId: booking.id,
    version: booking.version,
    status,
  })
}

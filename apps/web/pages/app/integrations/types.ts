import type { BookingEvent } from '@ipanema/contracts'

export type EventRecord = {
  id: string
  payload: BookingEvent
  attempts: number
  error: string | null
  deliveredAt: string | null
}

export type EventsProps = { companyId: string; refresh: () => void }

import type { Booking, Calendar, Hall } from '@ipanema/contracts'
import type { Selection } from '../../../components/booking/types'

export type ScheduleProps = {
  calendar: Calendar
  day: string
  onDay: (day: string) => void
  refresh: () => void
}

export type MobileScheduleProps = {
  halls: Hall[]
  bookings: Booking[]
  freeSlots: Selection[]
}

export type SlotsProps = {
  hall: Hall
  day: string
  columns: number[]
  free: number[]
  currentMinute: number
}

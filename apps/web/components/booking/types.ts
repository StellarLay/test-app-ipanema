import type { Booking, Calendar, Slot } from '@ipanema/contracts'

export type Selection = Pick<Slot, 'hallId' | 'start' | 'end'>
export type BookingDialog =
  | { kind: 'details'; booking: Booking }
  | { kind: 'create'; selection: Selection }
  | { kind: 'move'; selection: Selection; booking: Booking }

export type BookingFormProps = {
  calendar: Calendar
  day: string
  selection: Selection
  booking?: Booking
  isAdmin: boolean
  onClose: () => void
  onRefresh: () => void
  onSuccess: (booking: Booking) => void
}

export type DetailsProps = {
  booking: Booking
  onClose: () => void
  onCancel: () => void
  onConfirmed?: () => void
  onMove?: () => void
  onPayment?: (booking: Booking) => void
}

export type BookingDialogsProps = {
  calendar?: Calendar
  day?: string
  isAdmin?: boolean
  onRefresh: () => void
  onSaved?: (booking: Booking, moved: boolean) => void
  onCancelled?: () => void
  onConfirmed?: () => void
}

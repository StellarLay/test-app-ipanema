import { useState } from 'react'
import { isPast } from '../../../libs/format'
import { cancelBooking } from '../api'
import type { DetailsProps } from '../types'

export function useBookingDetails({ booking, onCancel }: DetailsProps) {
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const canEdit = booking.status !== 'cancelled' && !isPast(booking.date, booking.start)

  async function cancel() {
    setLoading(true)
    try {
      await cancelBooking(booking)
      onCancel()
    } catch (error) {
      setError((error as Error).message)
      setLoading(false)
    }
  }

  return { confirm, setConfirm, error, loading, canEdit, cancel }
}

import { useState } from 'react'
import { isPast } from '../../../libs/format'
import { cancelBooking, changePayment } from '../api'
import type { Payment } from '@ipanema/contracts'
import type { DetailsProps } from '../types'

export function useBookingDetails({ booking, onCancel, onPayment }: DetailsProps) {
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const canEdit = booking.status !== 'cancelled' && !isPast(booking.date, booking.start)

  const [series, setSeries] = useState(false)

  async function cancel() {
    setLoading(true)
    try {
      await cancelBooking(booking, series)
      onCancel()
    } catch (error) {
      setError((error as Error).message)
      setLoading(false)
    }
  }

  async function updatePayment(status: Payment) {
    setLoading(true)
    setError('')
    try {
      onPayment?.(await changePayment(booking, status))
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setLoading(false)
    }
  }
  return { confirm, setConfirm, error, loading, canEdit, cancel, series, setSeries, updatePayment }
}

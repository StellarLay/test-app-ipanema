import { useState } from 'react'
import { isPast } from '../../../libs/format'
import { cancelBooking, changePayment, confirmBooking } from '../api'
import type { Payment } from '@ipanema/contracts'
import type { DetailsProps } from '../types'

type Action = 'cancel' | 'payment' | 'confirm'

export const useBookingDetails = ({ booking, onCancel, onPayment, onConfirmed }: DetailsProps) => {
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [error, setError] = useState('')
  const [action, setAction] = useState<Action>()
  const canEdit = booking.status !== 'cancelled' && !isPast(booking.date, booking.start)

  const [series, setSeries] = useState(false)

  const run = async (action: Action, operation: () => Promise<void>) => {
    setAction(action)
    setError('')
    try {
      await operation()
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setAction(undefined)
    }
  }

  return {
    confirmCancel,
    setConfirmCancel,
    error,
    action,
    canEdit,
    series,
    setSeries,
    cancel: () =>
      run('cancel', async () => {
        await cancelBooking(booking, series)
        onCancel()
      }),
    confirm: () =>
      run('confirm', async () => {
        await confirmBooking(booking)
        onConfirmed?.()
      }),
    updatePayment: (status: Payment) =>
      run('payment', async () => {
        onPayment?.(await changePayment(booking, status))
      }),
  }
}

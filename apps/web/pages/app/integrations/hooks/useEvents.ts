import { useState } from 'react'
import useSWR from 'swr'
import type { Booking, Incoming } from '@ipanema/contracts'
import { isPast } from '../../../../libs/format'
import { eventsKey, sendStatus } from '../api'
import type { EventRecord, EventsProps } from '../types'

export const useEvents = ({ companyId, refresh }: EventsProps) => {
  const { data, error } = useSWR<EventRecord[]>(eventsKey(companyId), { refreshInterval: 3000 })
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState<string>()

  const send = async (booking: Booking, status: Incoming['status']) => {
    setSending(booking.id + status)
    try {
      await sendStatus(booking, status)
      setMessage('')
      refresh()
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setSending(undefined)
    }
  }

  /** Действия CRM доступны только для последней доставленной версии активной брони. */
  const events = data?.map((event) => {
    const { booking } = event.payload
    const newer = data.some(
      (item) => item.payload.booking.id === booking.id && item.payload.booking.version > booking.version,
    )
    return {
      ...event,
      canChange:
        !newer &&
        !!event.deliveredAt &&
        booking.status !== 'cancelled' &&
        !isPast(booking.date, booking.start),
    }
  })
  return { events, error, message, sending, send }
}

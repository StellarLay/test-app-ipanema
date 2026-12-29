import { useState } from 'react'
import useSWR from 'swr'
import type { Booking } from '@ipanema/contracts'
import { useBookingActions } from '../../../../components/booking/hooks/useBookingActions'
import { isPast } from '../../../../libs/format'

export const useAccount = () => {
  const { data, error, mutate } = useSWR<Booking[]>('/bookings')
  const { showDetails } = useBookingActions()
  const [view, setView] = useState('upcoming')
  const bookings = data?.filter((item) => {
    const active = item.status !== 'cancelled' && !isPast(item.date, item.start)
    return view === 'upcoming' ? active : !active
  })
  if (view === 'upcoming') bookings?.reverse()
  return { bookings, error, view, setView, showDetails, refresh: () => void mutate() }
}

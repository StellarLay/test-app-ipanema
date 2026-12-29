import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import useSWR from 'swr'
import { quote, weekday, type Calendar, type Booking } from '@ipanema/contracts'
import { useBookingActions } from '../../../../components/booking/hooks/useBookingActions'
import { availableEnds } from '../../../../components/booking/availability'
import { publicCalendarKey } from '../../../../libs/calendar'
import { durationLabel, money, today } from '../../../../libs/format'

const durations = Array.from({ length: 48 }, (_, index) => {
  const minutes = (index + 1) * 30
  return { value: String(minutes), label: durationLabel(minutes) }
})

export const usePublicBooking = () => {
  const { slug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const day = params.get('day') ?? today()
  const { data, error, mutate } = useSWR<Calendar>(publicCalendarKey(slug, day))
  const [duration, setDuration] = useState('60')
  const [hallId, setHallId] = useState<string>()
  const [locationId, setLocationId] = useState<string | null>(null)
  const [success, setSuccess] = useState<Booking>()
  const { create } = useBookingActions()
  const halls = data?.halls.filter((item) => !locationId || item.locationId === locationId) ?? []
  const hall = halls.find((item) => item.id === hallId) ?? halls[0]
  const location = data?.locations.find((item) => item.id === hall?.locationId)
  const work = hall?.hours.find((item) => item.day === weekday(day))
  const slots = []
  if (work && data && hall) {
    for (let start = work.start; start + Number(duration) <= work.end; start += 30) {
      const slot = { hallId: hall.id, date: day, start, end: start + Number(duration) }
      if (availableEnds(data, slot).includes(slot.end)) {
        slots.push({ slot, label: money(quote(hall, slot).total) })
      }
    }
  }
  return {
    data,
    error,
    day,
    duration,
    durations,
    hall,
    halls,
    location,
    locationId,
    setLocationId,
    work,
    slots,
    success,
    setSuccess,
    create,
    setHallId,
    setDuration,
    onDay: (day: string) => setParams({ day }),
    refresh: () => void mutate(),
  }
}

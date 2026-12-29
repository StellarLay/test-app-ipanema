import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { weekday, type Booking } from '@ipanema/contracts'
import { useBookingActions } from '../../../../components/booking/hooks/useBookingActions'
import { isPast, now, today, visitsLabel } from '../../../../libs/format'
import type { ScheduleProps } from '../types'

/** Дата и фильтр живут в URL. Сетка и занятость вычисляются из одного ответа календаря. */
export const useSchedule = ({ calendar, day, onDay }: ScheduleProps) => {
  const { create, showDetails } = useBookingActions()
  const [params, setParams] = useSearchParams()
  const [notice, setNotice] = useState('')
  const [minute, setMinute] = useState(now)
  const [showPending, setShowPending] = useState(false)
  const locationId = params.get('location')
  const filter = params.get('hall')
  const currentMinute = day === today() ? minute : -1

  useEffect(() => {
    const timer = setInterval(() => setMinute(now()), 30000)
    return () => clearInterval(timer)
  }, [])

  const locationHalls = calendar.halls.filter((hall) => !locationId || hall.locationId === locationId)
  const activeHalls = new Set(calendar.bookings.map((item) => item.hallId))
  const halls = locationHalls
    .filter((hall) => !filter || hall.id === filter)
    .sort((a, b) => Number(activeHalls.has(b.id)) - Number(activeHalls.has(a.id)))
  const hallIds = new Set(halls.map((hall) => hall.id))
  const visibleBookings = calendar.bookings.filter((item) => hallIds.has(item.hallId))
  const hours = halls.flatMap((hall) => hall.hours.filter((item) => item.day === weekday(day)))
  const start =
    Math.floor(
      Math.min(540, ...hours.map((item) => item.start), ...visibleBookings.map((item) => item.start)) / 60,
    ) * 60
  const end =
    Math.ceil(
      Math.max(1320, ...hours.map((item) => item.end), ...visibleBookings.map((item) => item.end)) / 60,
    ) * 60
  const columns = Array.from({ length: (end - start) / 30 }, (_, index) => start + index * 30)
  const grid = { gridTemplateColumns: '154px repeat(' + columns.length + ', minmax(40px, 1fr))' }
  const freeSlots = halls.flatMap((hall) => {
    const work = hall.hours.find((item) => item.day === weekday(day))
    if (!work) return []
    return columns
      .filter(
        (start) =>
          start >= work.start &&
          start < work.end &&
          !isPast(day, start) &&
          !calendar.busy.some((item) => item.hallId === hall.id && item.start <= start && start < item.end),
      )
      .map((start) => ({ hallId: hall.id, start, end: start + 30 }))
  })
  const pending = visibleBookings
    .filter((item) => item.status === 'pending' && !isPast(day, item.start))
    .sort((a, b) => a.start - b.start)
  const bookedMinutes = visibleBookings.reduce((sum, item) => sum + item.end - item.start, 0)

  const setFilter = (value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set('hall', value)
    else next.delete('hall')
    setParams(next, { replace: true })
  }

  const setLocation = (value: string | null) => {
    const next = new URLSearchParams(params)
    next.delete('hall')
    if (value) next.set('location', value)
    else next.delete('location')
    setParams(next, { replace: true })
  }

  const onSaved = (booking: Booking, moved: boolean) => {
    if (booking.date !== day) onDay(booking.date)
    if (moved) {
      setNotice(
        booking.status === 'pending' ? 'Бронь перенесена · Ожидает подтверждения' : 'Бронь перенесена',
      )
    } else if (booking.seriesId && booking.seriesSize) {
      setNotice('Серия создана · ' + visitsLabel(booking.seriesSize) + ' · Ожидают подтверждения')
    } else {
      setNotice('Бронь создана · Ожидает подтверждения')
    }
  }

  return {
    halls,
    locationHalls,
    locationId,
    setLocation,
    filter,
    setFilter,
    notice,
    setNotice,
    currentMinute,
    start,
    columns,
    grid,
    freeSlots,
    visibleBookings,
    pending,
    bookedMinutes,
    showPending,
    setShowPending,
    showDetails,
    onSaved,
    createBooking: () => create(freeSlots[0] ?? { hallId: halls[0].id, start: 540, end: 600 }),
  }
}

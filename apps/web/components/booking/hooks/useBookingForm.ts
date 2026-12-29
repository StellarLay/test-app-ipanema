import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { phone, quote, time, type Calendar } from '@ipanema/contracts'
import { z } from 'zod'
import useSWR from 'swr'
import { useSession } from '../../../libs/session'
import { companyCalendarKey } from '../../../libs/calendar'
import { availableEnds } from '../availability'
import { createBooking, moveBooking } from '../api'
import type { BookingFormProps } from '../types'
import { useDiscount } from './useDiscount'

const minutes = Array.from({ length: 48 }, (_, index) => index * 30)
const options = (values: number[]) => values.map((value) => ({ value: String(value), label: time(value) }))

/** Смена даты загружает отдельный календарь. Стоимость всегда вычисляется по актуальному тарифу. */
export const useBookingForm = ({
  calendar: initial,
  day: initialDay,
  selection,
  booking,
  isAdmin,
  onRefresh,
  onSuccess,
}: BookingFormProps) => {
  const { session } = useSession()
  const [day, setDay] = useState(initialDay)
  const [occurrences, setOccurrences] = useState(1)
  const discount = useDiscount(initial.company.id)
  const [interval, setSelection] = useState(selection)
  const [error, setError] = useState('')
  const [requestKey, setRequestKey] = useState({ payload: '', id: '' })
  const {
    data,
    error: calendarError,
    mutate,
  } = useSWR<Calendar>(day === initialDay ? null : companyCalendarKey(initial.company.id, day))
  const calendar = day === initialDay ? initial : data
  const hall = (calendar ?? initial).halls.find((item) => item.id === interval.hallId)
  const slot = { ...interval, date: day }
  const ends = calendar ? availableEnds(calendar, slot, booking?.id) : []
  const starts = minutes.filter(
    (start) => calendar && availableEnds(calendar, { ...slot, start }, booking?.id).length,
  )
  const applied = booking?.discount ?? discount.discount
  const price = hall && ends.includes(slot.end) ? quote(hall, slot, applied) : undefined
  const needsPhone = isAdmin && !booking
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(z.object({ clientPhone: needsPhone ? phone : z.string().optional() })),
    defaultValues: { clientPhone: needsPhone ? '7' : undefined },
  })

  const changeStart = (start: number, hallId = slot.hallId) => {
    if (!calendar) return
    const available = availableEnds(calendar, { ...slot, start, hallId }, booking?.id)
    const preferredEnd = start + slot.end - slot.start
    setSelection({ hallId, start, end: available.includes(preferredEnd) ? preferredEnd : start + 30 })
    setError('')
  }

  const changeHall = (hallId: string) => {
    if (!calendar) return
    const first = minutes.find(
      (start) => availableEnds(calendar, { ...slot, hallId, start }, booking?.id).length,
    )
    changeStart(first ?? -30, hallId)
  }

  const submit = handleSubmit(async ({ clientPhone }) => {
    if (!price) return
    try {
      const input = {
        slot,
        total: price.total,
        clientPhone,
        occurrences,
        promoCode: applied?.code,
        discountPercent: applied?.code ? undefined : applied?.percent,
      }
      const payload = JSON.stringify(input)
      const key = requestKey.payload === payload ? requestKey : { payload, id: crypto.randomUUID() }
      setRequestKey(key)
      const result = booking
        ? await moveBooking(booking, slot, price.total)
        : await createBooking(initial.company.id, input, key.id)
      onSuccess(result)
    } catch (error) {
      setError((error as Error).message)
      void mutate()
      onRefresh()
    }
  })

  return {
    session,
    day,
    slot,
    calendar,
    calendarError,
    error,
    price,
    discount,
    occurrences,
    setOccurrences,
    needsPhone,
    control,
    errors,
    isSubmitting,
    starts: options(starts),
    ends: options(ends),
    submit,
    changeHall,
    changeStart,
    changeDay: (value: string) => {
      setDay(value)
      setError('')
    },
    changeEnd: (end: number) => {
      setSelection({ ...interval, end })
      setError('')
    },
  }
}

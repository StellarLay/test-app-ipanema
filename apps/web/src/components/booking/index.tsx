import { useState } from 'react'
import { Alert, Button, Drawer, Select, Skeleton } from '@mantine/core'
import { Controller, useForm } from 'react-hook-form'
import { PhoneInput } from '../phone-input'
import { zodResolver } from '@hookform/resolvers/zod'
import { phone, quote, time, type Booking, type Calendar } from '@ipanema/contracts'
import { z } from 'zod'
import useSWR from 'swr'
import { DayPicker } from '../day-picker'
import { api } from '../../libs/api'
import { dayLabel, money, formatPhone, durationLabel } from '../../libs/format'
import { availableEnds } from './availability'
import { useSession } from '../../libs/session'
import { Login } from '../../pages/auth'

export type Selection = { hallId: string; start: number; end: number; booking?: Booking }

type Props = {
  calendar: Calendar
  day: string
  selection: Selection
  isAdmin: boolean
  onClose: () => void
  onRefresh: () => void
  onSuccess: (booking: Booking) => void
}

export function BookingDrawer({ calendar: initial, day: initialDay, selection, isAdmin, onClose, onRefresh, onSuccess }: Props) {
  const { session } = useSession()
  const booking = selection.booking
  const [day, setDay] = useState(initialDay)
  const { data, error: calendarError, mutate } = useSWR<Calendar>(
    day === initialDay ? null : '/companies/' + initial.company.id + '/calendar?day=' + day,
  )
  const calendar = day === initialDay ? initial : data
  const [hallId, setHallId] = useState(selection.hallId)
  const [start, setStart] = useState(selection.start)
  const [end, setEnd] = useState(selection.end)
  const [error, setError] = useState('')
  const [requestKey, setRequestKey] = useState({ payload: '', id: '' })
  const hall = initial.halls.find(item => item.id === hallId)!
  const slot = { hallId, date: day, start, end }
  const ends = calendar ? availableEnds(calendar, slot, booking?.id) : []
  const price = quote(hall, slot)
  const starts = Array.from({ length: 48 }, (_, index) => index * 30)
    .filter(start => calendar && availableEnds(calendar, { ...slot, start }, booking?.id).length)
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(z.object({ clientPhone: isAdmin && !booking ? phone : z.string().optional() })),
    defaultValues: { clientPhone: isAdmin && !booking ? '7' : undefined },
  })
  const options = (values: number[]) => values.map(value => ({ value: String(value), label: time(value) }))
  function changeStart(value: number) {
    setStart(value)
    const options = calendar ? availableEnds(calendar, { ...slot, start: value }, booking?.id) : []
    setEnd(options.includes(value + end - start) ? value + end - start : value + 30)
    setError('')
  }

  async function submit(values: { clientPhone?: string }) {
    const path = '/companies/' + initial.company.id + '/bookings'
    const body = { slot, total: price.total, clientPhone: values.clientPhone, version: booking?.version }
    const payload = JSON.stringify(body)
    const key = requestKey.payload === payload ? requestKey : { payload, id: crypto.randomUUID() }
    setRequestKey(key)
    try {
      const result = await api<Booking>(booking ? path + '/' + booking.id : path,
        booking ? 'PATCH' : 'POST', body, key.id)
      onSuccess(result)
    } catch (error) {
      setError((error as Error).message)
      void mutate()
      onRefresh()
    }
  }

  return <Drawer opened onClose={onClose} position="right" padding="xl" size="md"
    title={<span className="text-xl font-semibold">{booking ? 'Перенести бронь' : 'Бронирование'}</span>}>
    <div className="mb-5 text-sm text-slate-500">{initial.company.name} · {dayLabel(day)} · МСК</div>
    <div className="grid gap-4">
      {isAdmin && <DayPicker day={day} publicView onChange={value => { setDay(value); setError('') }} />}
      {calendarError && <Alert color="red">{calendarError.message}</Alert>}
      <Select label="Зал" data={initial.halls.map(item => ({ label: item.name, value: item.id }))}
        searchable nothingFoundMessage="Зал не найден"
        disabled={!calendar}
        value={hallId} allowDeselect={false} onChange={value => {
          if (!value || !calendar) return
          setHallId(value)
          const first = Array.from({ length: 48 }, (_, i) => i * 30)
            .find(start => availableEnds(calendar, { ...slot, hallId: value, start }, booking?.id).length)
          setStart(first ?? -30)
          setEnd((first ?? -30) + 30)
        }} />
      {!calendar ? <Skeleton height={160} radius="lg" visible={!calendarError} /> : <>
      <div className="grid grid-cols-2 gap-3">
        <Select label="Начало" data={options(starts)} value={String(start)} allowDeselect={false}
          searchable nothingFoundMessage="Нет такого времени"
          placeholder="Нет времени" onChange={value => changeStart(Number(value))} />
        <Select label="Окончание" data={options(ends)} value={String(end)} allowDeselect={false}
          searchable nothingFoundMessage="Нет такого времени"
          onChange={value => setEnd(Number(value))} />
      </div>
      {ends.includes(end) ? <div className="rounded-xl bg-indigo-50 p-4 text-sm text-indigo-950">
        {price.parts.map(part => <div key={part.start} className="mb-2 flex justify-between gap-2">
          <span>{time(part.start)}–{time(part.end)} · {money(part.price * 100)}/ч</span>
          <span>{money(part.amount)}</span>
        </div>)}
        <div className="mt-3 flex items-center justify-between border-t border-indigo-100 pt-3 font-semibold">
          <span>Итого за {durationLabel(end - start)}</span><span className="text-xl">{money(price.total)}</span>
        </div>
      </div> : <Alert color="orange">Выберите свободное время</Alert>}
      </>}
      {error && <Alert color="red">{error}</Alert>}
      {session ? <form onSubmit={handleSubmit(submit)} className="grid gap-4">
        {isAdmin && !booking ? <Controller name="clientPhone" control={control} render={({ field }) =>
          <PhoneInput label="Телефон клиента" inputRef={field.ref} value={field.value} onChange={field.onChange}
            onBlur={field.onBlur} error={errors.clientPhone?.message} />} /> :
          <p className="text-sm text-slate-600">Клиент · {formatPhone(booking?.phone ?? session.phone)}</p>}
        <Button size="md" type="submit" disabled={!ends.includes(end)} loading={isSubmitting}>
          {booking ? 'Сохранить перенос' : 'Подтвердить бронь'}
        </Button>
      </form> : <><p className="mt-2 font-semibold">Войдите, чтобы забронировать</p><Login /></>}
    </div>
  </Drawer>
}

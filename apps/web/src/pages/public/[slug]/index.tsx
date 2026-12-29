import { useState } from 'react'
import { Alert, Button, Loader, Select } from '@mantine/core'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import useSWR from 'swr'
import { quote, time, weekday, type Calendar, type Booking } from '@ipanema/contracts'
import { BookingDrawer, type Selection } from '../../../components/booking'
import { availableEnds } from '../../../components/booking/availability'
import { DayPicker } from '../../../components/day-picker'
import { dayLabel, money, today } from '../../../libs/format'

export function PublicBooking() {
  const { slug } = useParams()
  const [params, setParams] = useSearchParams()
  const day = params.get('day') ?? today()
  const { data, error, mutate } = useSWR<Calendar>('/public/' + slug + '?day=' + day)
  const [duration, setDuration] = useState('60')
  const [selection, setSelection] = useState<Selection>()
  const [success, setSuccess] = useState<Booking>()
  if (error) return <Alert color="red">{error.message}</Alert>
  if (!data) return <Loader />
  return <section className="mx-auto max-w-4xl">
    <div className="mb-6">
      <p className="mb-1 text-sm font-medium text-teal-700">{data.company.name}</p>
      <h1 className="text-3xl font-semibold tracking-tight">Выберите зал и время</h1>
    </div>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <DayPicker day={day} publicView onChange={value => setParams({ day: value })} />
      <Select aria-label="Продолжительность" value={duration} onChange={value => value && setDuration(value)}
        allowDeselect={false} className="w-36"
        data={Array.from({ length: 16 }, (_, index) => ({
          value: String((index + 1) * 30), label: (index + 1) / 2 + ' ч',
        }))} />
    </div>
    {success && <Alert className="mb-4" withCloseButton onClose={() => setSuccess(undefined)}>
      Бронь создана · {success.hallName}, {dayLabel(success.date)}, {time(success.start)}–{time(success.end)}.
      <Link to="/account" className="ml-2 underline">Мои бронирования</Link>
    </Alert>}
    <p className="mb-4 text-sm text-slate-500">Стоимость за выбранное время · МСК</p>
    <div className="grid gap-4">
      {data.halls.map(hall => {
        const work = hall.hours.find(item => item.day === weekday(day))
        const slots = []
        if (work) {
          for (let start = work.start; start + Number(duration) <= work.end; start += 30) {
            const slot = { hallId: hall.id, date: day, start, end: start + Number(duration) }
            if (availableEnds(data, slot).includes(slot.end)) slots.push(slot)
          }
        }
        return <article key={hall.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-lg font-semibold">{hall.name}</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7">
            {slots.map(slot => <Button key={slot.start} variant="light" h={56} px={4} onClick={() => setSelection(slot)}>
              <span className="grid gap-1 text-sm">{time(slot.start)}
                <span className="text-xs font-normal">{money(quote(hall, slot).total)}</span>
              </span>
            </Button>)}
          </div>
          {!slots.length && <p className="text-sm text-slate-500">{work ? 'Нет свободного времени' : 'Выходной'}</p>}
        </article>
      })}
    </div>
    {selection && <BookingDrawer calendar={data} selection={selection} day={day} isAdmin={false}
      onClose={() => setSelection(undefined)} onRefresh={() => void mutate()}
      onSuccess={booking => { setSelection(undefined); setSuccess(booking); void mutate() }} />}
  </section>
}

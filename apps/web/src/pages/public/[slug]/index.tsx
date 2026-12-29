import { useState } from 'react'
import { Alert, Button, Select } from '@mantine/core'
import { ScreenSkeleton } from '../../../components/skeletons'
import { IconChevronRight, IconClock } from '@tabler/icons-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import useSWR from 'swr'
import { quote, time, weekday, type Calendar, type Booking } from '@ipanema/contracts'
import { BookingDrawer, type Selection } from '../../../components/booking'
import { availableEnds } from '../../../components/booking/availability'
import { DayPicker, WeekStrip } from '../../../components/day-picker'
import { dayLabel, durationLabel, money, today } from '../../../libs/format'

const durations = Array.from({ length: 48 }, (_, index) => {
  const minutes = (index + 1) * 30
  return { value: String(minutes), label: durationLabel(minutes) }
})

export function PublicBooking() {
  const { slug } = useParams()
  const [params, setParams] = useSearchParams()
  const day = params.get('day') ?? today()
  const { data, error, mutate } = useSWR<Calendar>('/public/' + slug + '?day=' + day)
  const [duration, setDuration] = useState('60')
  const [hallId, setHallId] = useState<string>()
  const [selection, setSelection] = useState<Selection>()
  const [success, setSuccess] = useState<Booking>()
  if (error) return <Alert color="red">{error.message}</Alert>
  if (!data) return <ScreenSkeleton page="public" />
  const hall = data.halls.find(item => item.id === hallId) ?? data.halls[0]
  const work = hall?.hours.find(item => item.day === weekday(day))
  const slots = []
  if (work) {
    for (let start = work.start; start + Number(duration) <= work.end; start += 30) {
      const slot = { hallId: hall.id, date: day, start, end: start + Number(duration) }
      if (availableEnds(data, slot).includes(slot.end)) slots.push(slot)
    }
  }
  const onDay = (day: string) => setParams({ day })
  return <section className="mx-auto max-w-5xl">
    <div className="studio-photo mb-5 rounded-2xl px-6 py-7 text-white sm:px-9 sm:py-10">
      <p className="mb-1 text-sm font-bold text-indigo-100">Бронирование залов</p>
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{data.company.name}</h1>
    </div>
    {success && <Alert className="mb-4" withCloseButton onClose={() => setSuccess(undefined)}>
      Бронь создана · {success.hallName}, {dayLabel(success.date)}, {time(success.start)}–{time(success.end)}.
      <Link to="/account" className="ml-2 font-bold underline">Мои бронирования</Link>
    </Alert>}
    {!hall ? <Alert>Залы пока не добавлены</Alert> :
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden self-start rounded-2xl border border-slate-200 bg-white p-3 md:block">
          <h2 className="px-3 py-2 text-sm font-bold">Залы</h2>
          <div className="max-h-[55vh] overflow-auto">
            {data.halls.map(item => <button key={item.id} aria-pressed={hall.id === item.id}
              onClick={() => setHallId(item.id)}
              className={'flex w-full items-center justify-between gap-2 rounded-xl p-3 text-left text-sm font-bold ' +
                (hall.id === item.id ? 'bg-indigo-100 text-indigo-800' : 'hover:bg-slate-50')}>
              <span>{item.name}</span><IconChevronRight size={16} />
            </button>)}
          </div>
        </aside>
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <Select label="Зал" className="mb-4 md:hidden" searchable value={hall.id} allowDeselect={false}
            data={data.halls.map(item => ({ label: item.name, value: item.id }))}
            onChange={value => setHallId(value ?? undefined)} />
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="hidden text-xl font-extrabold md:block">{hall.name}</h2>
            <DayPicker day={day} publicView onChange={onDay} />
          </div>
          <WeekStrip day={day} publicView onChange={onDay} />
          <div className="my-5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold">Продолжительность</span>
            <Select aria-label="Продолжительность" value={duration} onChange={value => value && setDuration(value)}
              leftSection={<IconClock size={17} />} allowDeselect={false} className="w-32 sm:w-36" data={durations} />
          </div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-5">
            <h3 className="font-extrabold">Свободное время</h3>
            <span className="text-xs font-medium text-slate-500">МСК · цена за бронь</span>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
            {slots.map(slot => <Button key={slot.start} variant="light" h={62} px={4} onClick={() => setSelection(slot)}>
              <span className="grid gap-1.5 text-base font-extrabold">{time(slot.start)}
                <span className="text-xs font-semibold">{money(quote(hall, slot).total)}</span>
              </span>
            </Button>)}
          </div>
          {!slots.length && <Alert color="gray">{work ? 'Нет свободного времени. Выберите другую дату или длительность.' : 'В этот день зал закрыт.'}</Alert>}
        </div>
      </div>}
    {selection && <BookingDrawer calendar={data} selection={selection} day={day} isAdmin={false}
      onClose={() => setSelection(undefined)} onRefresh={() => void mutate()}
      onSuccess={booking => { setSelection(undefined); setSuccess(booking); void mutate() }} />}
  </section>
}

import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Alert, Button, Select } from '@mantine/core'
import { IconPlus, IconSearch } from '@tabler/icons-react'
import { time, weekday, type Booking, type Calendar } from '@ipanema/contracts'
import { BookingDrawer, type Selection } from '../../../components/booking'
import { Details } from '../../../components/booking/details'
import { DayPicker, WeekStrip } from '../../../components/day-picker'
import { dayLabel, formatPhone, isPast, money, now, today } from '../../../libs/format'
import { MobileSchedule } from './mobile'

export function Schedule({ calendar, day, onDay, refresh }: {
  calendar: Calendar; day: string; onDay: (day: string) => void; refresh: () => void
}) {
  const [selected, setSelected] = useState<Booking>()
  const [editing, setEditing] = useState<Selection>()
  const [params, setParams] = useSearchParams()
  const filter = params.get('hall')
  const setFilter = (value: string | null) => {
    if (value) params.set('hall', value)
    else params.delete('hall')
    setParams(params, { replace: true })
  }
  const [notice, setNotice] = useState('')
  const halls = calendar.halls.filter(hall => !filter || hall.id === filter)
  const hours = halls.flatMap(hall => hall.hours.filter(item => item.day === weekday(day)))
  const start = Math.floor(Math.min(540, ...hours.map(item => item.start), ...calendar.bookings.map(item => item.start)) / 60) * 60
  const end = Math.ceil(Math.max(1320, ...hours.map(item => item.end), ...calendar.bookings.map(item => item.end)) / 60) * 60
  const columns = Array.from({ length: (end - start) / 30 }, (_, index) => start + index * 30)
  const grid = { gridTemplateColumns: '154px repeat(' + columns.length + ', minmax(40px, 1fr))' }
  const currentMinute = day === today() ? now() : -1
  const freeSlots = halls.flatMap(hall => columns.filter(start => {
    const work = hall.hours.find(item => item.day === weekday(day))
    return work && start >= work.start && start < work.end && !isPast(day, start) &&
      !calendar.busy.some(item => item.hallId === hall.id && item.start <= start && start < item.end)
  }).map(start => ({ hallId: hall.id, start, end: start + 30 })))
  const firstFree = freeSlots[0]
  const visibleBookings = calendar.bookings.filter(item => !filter || item.hallId === filter)

  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">{dayLabel(day)}</h2>
        <p className="mt-1 text-sm font-medium text-slate-500">Броней: {visibleBookings.length} · Залов: {halls.length} · МСК</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <DayPicker day={day} onChange={onDay} />
        <Select placeholder="Все залы" clearable searchable value={filter} onChange={setFilter}
          leftSection={<IconSearch size={16}/>} nothingFoundMessage="Зал не найден"
          data={calendar.halls.map(hall => ({ label: hall.name, value: hall.id }))} className="w-36 sm:w-44" />
        <Button leftSection={<IconPlus size={18}/>} disabled={!halls.length}
          onClick={() => setEditing(firstFree ?? { hallId: halls[0].id, start: 540, end: 600 })}>
          Новая бронь
        </Button>
      </div>
    </div>
    <div className="mb-5"><WeekStrip day={day} onChange={onDay} /></div>
    {notice && <Alert className="mb-4" withCloseButton onClose={() => setNotice('')}>{notice}</Alert>}
    <MobileSchedule halls={halls} bookings={visibleBookings} freeSlots={freeSlots}
      onSelect={setSelected} onCreate={setEditing} />
    <div className="hidden max-h-[65vh] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
      <div className="sticky top-0 z-20 grid min-w-max bg-[#edf0fa] text-xs font-bold text-slate-600" style={grid}>
        <div className="sticky left-0 z-10 bg-[#edf0fa] p-3">Зал</div>
        {columns.filter(value => value % 60 === 0).map(value =>
          <span key={value} className="col-span-2 border-l border-slate-200 py-3 pl-2">{time(value)}</span>)}
      </div>
      {halls.map(hall => {
        const work = hall.hours.find(item => item.day === weekday(day))
        const bookings = calendar.bookings.filter(item => item.hallId === hall.id)
        return <div key={hall.id} className="grid min-w-max border-t border-slate-200" style={grid}>
          <div className="sticky left-0 z-10 row-start-1 flex h-16 flex-col justify-center border-r border-slate-200 bg-white px-3">
            <b className="truncate text-sm">{hall.name}</b>
            <span className="text-xs text-slate-500">{work ? money(hall.price * 100) + '/ч' : 'Выходной'}</span>
          </div>
          {columns.map((value, index) => {
            const free = work && value >= work.start && value < work.end && !isPast(day, value)
              && !bookings.some(item => item.start <= value && item.end > value)
            return <button key={value} disabled={!free} aria-label={hall.name + ' ' + time(value)}
              title={free ? hall.name + ' · ' + time(value) : undefined}
              style={{ gridColumn: index + 2, gridRow: 1 }}
              className={'group relative flex items-center justify-center border-r ' +
                (value % 60 ? 'border-slate-200 ' : 'border-slate-100 ') +
                (free ? 'hover:bg-indigo-100 focus-visible:bg-indigo-100' : 'bg-slate-100')}
              onClick={() => setEditing({ hallId: hall.id, start: value, end: value + 30 })}>
              {free && <IconPlus size={18} className="text-indigo-600 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />}
              {currentMinute >= value && currentMinute < value + 30 &&
                <span className="pointer-events-none absolute inset-y-0 z-5 w-0.5 bg-rose-400"
                  style={{ left: (currentMinute - value) / 30 * 100 + '%' }} />}
            </button>
          })}
          {bookings.map(item => <button key={item.id} onClick={() => setSelected(item)}
            title={formatPhone(item.phone) + ' · ' + time(item.start) + '–' + time(item.end)}
            style={{ gridColumn: (item.start - start) / 30 + 2 + ' / span ' + (item.end - item.start) / 30, gridRow: 1 }}
            className={'relative z-1 m-1 overflow-hidden rounded-md border-l-3 px-1.5 text-left text-xs hover:brightness-95 ' +
              (item.status === 'confirmed' ? 'border-indigo-500 bg-indigo-100 text-indigo-900' : 'border-orange-400 bg-orange-100 text-orange-900')}>
            {item.end - item.start === 30 ? <span className="block text-center text-xs font-bold">30</span> : <>
              <b className="block truncate">{time(item.start)}–{time(item.end)}</b>
              <span className="block truncate">{formatPhone(item.phone)}</span>
            </>}
          </button>)}
        </div>
      })}
    </div>
    <div className="mt-4 hidden flex-wrap gap-4 text-xs text-slate-600 md:flex">
      {['Свободно', 'Недоступно', 'Ожидает подтверждения', 'Подтверждено'].map((label, index) =>
        <span key={label} className="flex items-center gap-1.5">
          <span className={'size-3 rounded-sm border border-slate-200 ' +
            ['bg-white', 'bg-slate-100', 'bg-orange-100', 'bg-indigo-100'][index]} />{label}
        </span>)}
    </div>
    {selected && <Details booking={selected} onClose={() => setSelected(undefined)}
      onCancel={() => { setSelected(undefined); setNotice('Бронь отменена'); refresh() }}
      onMove={() => { setEditing({ ...selected, booking: selected }); setSelected(undefined) }} />}
    {editing && <BookingDrawer calendar={calendar} selection={editing} day={day} isAdmin onRefresh={refresh}
      onClose={() => setEditing(undefined)} onSuccess={booking => {
        if (booking.date !== day) onDay(booking.date)
        setNotice(editing.booking ? 'Бронь перенесена' : 'Бронь создана')
        setEditing(undefined)
        refresh()
      }} />}
  </>
}

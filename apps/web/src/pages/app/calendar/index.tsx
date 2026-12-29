import { useState } from 'react'
import { Alert, Button, Select } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { time, weekday, type Booking, type Calendar } from '@ipanema/contracts'
import { BookingDrawer, type Selection } from '../../../components/booking'
import { Details } from '../../../components/booking/details'
import { DayPicker } from '../../../components/day-picker'
import { dayLabel, isPast, money } from '../../../libs/format'

export function Schedule({ calendar, day, onDay, refresh }: {
  calendar: Calendar; day: string; onDay: (day: string) => void; refresh: () => void
}) {
  const [selected, setSelected] = useState<Booking>()
  const [editing, setEditing] = useState<Selection>()
  const [filter, setFilter] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const halls = calendar.halls.filter(hall => !filter || hall.id === filter)
  const hours = halls.flatMap(hall => hall.hours.filter(item => item.day === weekday(day)))
  const start = Math.floor(Math.min(540, ...hours.map(item => item.start)) / 60) * 60
  const end = Math.ceil(Math.max(1320, ...hours.map(item => item.end)) / 60) * 60
  const columns = Array.from({ length: (end - start) / 30 }, (_, index) => start + index * 30)
  const grid = { gridTemplateColumns: '160px repeat(' + columns.length + ', minmax(42px, 1fr))' }
  const firstFree = halls.flatMap(hall => columns.filter(start => {
    const work = hall.hours.find(item => item.day === weekday(day))
    return work && start >= work.start && start < work.end && !isPast(day, start) &&
      !calendar.busy.some(item => item.hallId === hall.id && item.start <= start && start < item.end)
  }).map(start => ({ hallId: hall.id, start, end: start + 30 })))[0]

  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-xl font-semibold">{dayLabel(day)}</h2>
        <p className="text-sm text-slate-500">{calendar.bookings.length} бронирований · МСК</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <DayPicker day={day} onChange={onDay} />
        <Select placeholder="Все залы" clearable searchable value={filter} onChange={setFilter}
          data={calendar.halls.map(hall => ({ label: hall.name, value: hall.id }))} className="w-44" />
        <Button leftSection={<IconPlus size={18}/>} disabled={!firstFree} onClick={() => setEditing(firstFree)}>
          Новая бронь
        </Button>
      </div>
    </div>
    {notice && <Alert className="mb-4" withCloseButton onClose={() => setNotice('')}>{notice}</Alert>}
    <div className="max-h-[65vh] overflow-auto rounded-xl border border-slate-200 bg-white">
      <div className="sticky top-0 z-20 grid min-w-max bg-slate-50 text-xs font-medium text-slate-500" style={grid}>
        <div className="sticky left-0 z-10 bg-slate-50 p-3">Зал</div>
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
            return <button key={value} disabled={!free} aria-label={hall.name + ' ' + time(value)}
              style={{ gridColumn: index + 2, gridRow: 1 }}
              className={'border-r border-slate-100 ' + (free ? 'hover:bg-teal-100' : 'bg-slate-100')}
              onClick={() => setEditing({ hallId: hall.id, start: value, end: value + 30 })} />
          })}
          {bookings.map(item => <button key={item.id} onClick={() => setSelected(item)}
            title={item.phone + ' · ' + time(item.start) + '–' + time(item.end)}
            style={{ gridColumn: (item.start - start) / 30 + 2 + ' / span ' + (item.end - item.start) / 30, gridRow: 1 }}
            className={'m-1 overflow-hidden rounded-md px-1.5 text-left text-xs hover:brightness-95 ' +
              (item.status === 'confirmed' ? 'bg-teal-100 text-teal-900' : 'bg-amber-100 text-amber-900')}>
            <b className="block truncate">{time(item.start)}–{time(item.end)}</b>
            <span className="block truncate">{item.phone}</span>
          </button>)}
        </div>
      })}
    </div>
    <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600">
      {['Свободно', 'Недоступно', 'Ожидает подтверждения', 'Подтверждено'].map((label, index) =>
        <span key={label} className="flex items-center gap-1.5">
          <span className={'size-3 rounded-sm border border-slate-200 ' +
            ['bg-white', 'bg-slate-100', 'bg-amber-100', 'bg-teal-100'][index]} />{label}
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

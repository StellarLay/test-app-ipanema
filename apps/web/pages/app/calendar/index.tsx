import { Alert, Button, Select, Popover } from '@mantine/core'
import { IconPlus, IconSearch, IconClock, IconChevronDown } from '@tabler/icons-react'
import { Slots } from './slots'
import { time, weekday } from '@ipanema/contracts'
import { BookingDialogs } from '../../../components/booking/dialogs'
import { DayPicker, WeekStrip } from '../../../components/day-picker'
import { dayLabel, durationLabel, formatPhone, money } from '../../../libs/format'
import { MobileSchedule } from './mobile'
import { useSchedule } from './hooks/useSchedule'
import type { ScheduleProps } from './types'

export const Schedule = (props: ScheduleProps) => {
  const { calendar, day, onDay, refresh } = props
  const {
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
    createBooking,
  } = useSchedule(props)

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">{dayLabel(day)}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-slate-500">
            <span>
              Броней: {visibleBookings.length} · Залов: {halls.length} · МСК
            </span>
            {bookedMinutes > 0 && (
              <span className="flex items-center gap-1">
                <IconClock size={15} /> {durationLabel(bookedMinutes)}
              </span>
            )}
            {pending.length > 0 && (
              <Popover opened={showPending} onChange={setShowPending} position="bottom-start" shadow="md">
                <Popover.Target>
                  <button
                    onClick={() => setShowPending(!showPending)}
                    className="flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-1 text-xs font-bold text-orange-800"
                  >
                    Ожидают: {pending.length}
                    <IconChevronDown size={14} />
                  </button>
                </Popover.Target>
                <Popover.Dropdown className="max-h-80 max-w-[90vw] overflow-auto">
                  <h3 className="mb-2 font-bold">Ожидают подтверждения</h3>
                  {pending.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setShowPending(false)
                        showDetails(item)
                      }}
                      className="flex w-full items-center gap-3 rounded-lg p-2 text-left text-sm hover:bg-indigo-50"
                    >
                      <b>{time(item.start)}</b>
                      <span>{item.hallName}</span>
                    </button>
                  ))}
                </Popover.Dropdown>
              </Popover>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <DayPicker day={day} onChange={onDay} />
          {calendar.locations.length > 1 && (
            <Select
              placeholder="Все локации"
              clearable
              value={locationId}
              className="w-40"
              onChange={setLocation}
              data={calendar.locations.map((item) => ({ label: item.name, value: item.id }))}
            />
          )}
          <Select
            placeholder="Все залы"
            clearable
            searchable
            value={filter}
            onChange={setFilter}
            leftSection={<IconSearch size={16} />}
            nothingFoundMessage="Зал не найден"
            data={locationHalls.map((hall) => ({ label: hall.name, value: hall.id }))}
            className="w-36 sm:w-44"
          />
          <Button leftSection={<IconPlus size={18} />} disabled={!halls.length} onClick={createBooking}>
            Новая бронь
          </Button>
        </div>
      </div>
      <div className="mb-5">
        <WeekStrip day={day} onChange={onDay} />
      </div>
      {notice && (
        <Alert className="mb-4" withCloseButton onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}
      <MobileSchedule halls={halls} bookings={visibleBookings} freeSlots={freeSlots} />
      <div className="hidden max-h-[65vh] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
        <div
          className="sticky top-0 z-20 grid min-w-max bg-[#edf0fa] text-xs font-bold text-slate-600"
          style={grid}
        >
          <div className="sticky left-0 z-10 bg-[#edf0fa] p-3">Зал</div>
          {columns
            .filter((value) => value % 60 === 0)
            .map((value) => (
              <span key={value} className="relative col-span-2 border-l border-slate-200 py-3 pl-2">
                {currentMinute >= value && currentMinute < value + 60 ? '' : time(value)}
                {currentMinute >= value && currentMinute < value + 60 && (
                  <span
                    className="absolute bottom-0 -translate-x-1/2 rounded-t-md bg-rose-500 px-2 py-0.5 text-white"
                    style={{ left: ((currentMinute - value) / 60) * 100 + '%' }}
                  >
                    {time(currentMinute)}
                  </span>
                )}
              </span>
            ))}
        </div>
        {halls.map((hall) => {
          const work = hall.hours.find((item) => item.day === weekday(day))
          const bookings = calendar.bookings.filter((item) => item.hallId === hall.id)
          return (
            <div key={hall.id} className="grid min-w-max border-t border-slate-200" style={grid}>
              <div className="sticky left-0 z-10 row-start-1 flex h-16 flex-col justify-center border-r border-slate-200 bg-white px-3">
                <b className="truncate text-sm">{hall.name}</b>
                <span className="text-xs text-slate-500">
                  {work ? money(hall.price * 100) + '/ч' : 'Выходной'}
                </span>
              </div>
              <Slots
                hall={hall}
                day={day}
                columns={columns}
                currentMinute={currentMinute}
                free={freeSlots.filter((slot) => slot.hallId === hall.id).map((slot) => slot.start)}
              />
              {bookings.map((item) => (
                <button
                  key={item.id}
                  onClick={() => showDetails(item)}
                  title={
                    formatPhone(item.phone) +
                    ' · ' +
                    time(item.start) +
                    '–' +
                    time(item.end) +
                    ' · ' +
                    money(item.total)
                  }
                  aria-label={
                    item.hallName +
                    ' · ' +
                    time(item.start) +
                    '–' +
                    time(item.end) +
                    ' · ' +
                    formatPhone(item.phone)
                  }
                  style={{
                    gridColumn: (item.start - start) / 30 + 2 + ' / span ' + (item.end - item.start) / 30,
                    gridRow: 1,
                  }}
                  className={
                    'relative z-1 m-1 overflow-hidden rounded-md border-l-3 px-1.5 text-left text-xs hover:brightness-95 ' +
                    (item.status === 'confirmed'
                      ? 'border-indigo-500 bg-indigo-100 text-indigo-900'
                      : 'border-orange-400 bg-orange-100 text-orange-900')
                  }
                >
                  {item.end - item.start === 30 ? (
                    <span className="block text-center text-xs font-bold">30</span>
                  ) : (
                    <>
                      <b className="block truncate">
                        {time(item.start)}–{time(item.end)}
                      </b>
                      <span className="block truncate">
                        {item.payment === 'paid' ? '✓ ' : ''}
                        {item.end - item.start < 90 ? money(item.total) : formatPhone(item.phone)}
                      </span>
                    </>
                  )}
                </button>
              ))}
            </div>
          )
        })}
      </div>
      <div className="mt-4 hidden flex-wrap gap-4 text-xs text-slate-600 md:flex">
        {['Свободно', 'Недоступно', 'Ожидает подтверждения', 'Подтверждено'].map((label, index) => (
          <span key={label} className="flex items-center gap-1.5">
            <span
              className={
                'size-3 rounded-sm border border-slate-200 ' +
                ['bg-white', 'bg-slate-100', 'bg-orange-100', 'bg-indigo-100'][index]
              }
            />
            {label}
          </span>
        ))}
        <span className="ml-auto">Потяните по свободным ячейкам, чтобы выбрать интервал</span>
      </div>
      <BookingDialogs
        calendar={calendar}
        day={day}
        isAdmin
        onRefresh={refresh}
        onSaved={onSaved}
        onConfirmed={() => setNotice('Бронь подтверждена')}
        onCancelled={() => setNotice('Бронь отменена')}
      />
    </>
  )
}

import { Alert, Button, Select } from '@mantine/core'
import { ScreenSkeleton } from '../../../components/skeletons'
import { IconChevronRight, IconClock } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import { time } from '@ipanema/contracts'
import { BookingDialogs } from '../../../components/booking/dialogs'
import { DayPicker, WeekStrip } from '../../../components/day-picker'
import { dayLabel, visitsLabel } from '../../../libs/format'
import { usePublicBooking } from './hooks/usePublicBooking'

export const PublicBooking = () => {
  const {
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
    onDay,
    refresh,
  } = usePublicBooking()
  if (error) return <Alert color="red">{error.message}</Alert>
  if (!data) return <ScreenSkeleton page="public" />
  return (
    <section className="mx-auto max-w-5xl">
      <div className="studio-photo mb-5 rounded-2xl px-6 py-7 text-white sm:px-9 sm:py-10">
        <p className="mb-1 text-sm font-bold text-indigo-100">Бронирование залов</p>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{data.company.name}</h1>
      </div>
      {success && (
        <Alert className="mb-4" withCloseButton onClose={() => setSuccess(undefined)}>
          {success.seriesId && success.seriesSize
            ? 'Серия создана · ' + visitsLabel(success.seriesSize) + ' · '
            : 'Бронь создана · '}
          {success.hallName}, {dayLabel(success.date)}, {time(success.start)}–{time(success.end)}.
          {success.seriesId ? ' Ожидают подтверждения.' : ' Ожидает подтверждения.'}
          <Link to="/account" className="ml-2 font-bold underline">
            Мои бронирования
          </Link>
        </Alert>
      )}
      {data.locations.length > 1 && (
        <Select
          aria-label="Локация"
          placeholder="Все локации"
          clearable
          value={locationId}
          onChange={setLocationId}
          className="mb-4 max-w-xs"
          data={data.locations.map((item) => ({ label: item.name, value: item.id }))}
        />
      )}
      {!hall ? (
        <Alert>{locationId ? 'В этой локации пока нет залов' : 'Залы пока не добавлены'}</Alert>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="hidden self-start rounded-2xl border border-slate-200 bg-white p-3 md:block">
            <h2 className="px-3 py-2 text-sm font-bold">Залы</h2>
            <div className="max-h-[55vh] overflow-auto">
              {halls.map((item) => (
                <button
                  key={item.id}
                  aria-pressed={hall.id === item.id}
                  onClick={() => setHallId(item.id)}
                  className={
                    'flex w-full items-center justify-between gap-2 rounded-xl p-3 text-left text-sm font-bold ' +
                    (hall.id === item.id ? 'bg-indigo-100 text-indigo-800' : 'hover:bg-slate-50')
                  }
                >
                  <span>{item.name}</span>
                  <IconChevronRight size={16} />
                </button>
              ))}
            </div>
          </aside>
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <Select
              label="Зал"
              className="mb-4 md:hidden"
              searchable
              value={hall.id}
              allowDeselect={false}
              data={halls.map((item) => ({ label: item.name, value: item.id }))}
              onChange={(value) => setHallId(value ?? undefined)}
            />
            {location && (
              <p className="mb-3 text-sm text-slate-500">
                {location.name} {location.address && '· ' + location.address}
              </p>
            )}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="hidden text-xl font-extrabold md:block">{hall.name}</h2>
              <DayPicker day={day} publicView onChange={onDay} />
            </div>
            <WeekStrip day={day} publicView onChange={onDay} />
            <div className="my-5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold">Продолжительность</span>
              <Select
                aria-label="Продолжительность"
                value={duration}
                onChange={(value) => value && setDuration(value)}
                leftSection={<IconClock size={17} />}
                allowDeselect={false}
                className="w-32 sm:w-36"
                data={durations}
              />
            </div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-5">
              <h3 className="font-extrabold">Свободное время</h3>
              <span className="text-xs font-medium text-slate-500">МСК · цена за бронь</span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
              {slots.map(({ slot, label }) => (
                <Button key={slot.start} variant="light" h={62} px={4} onClick={() => create(slot)}>
                  <span className="grid gap-1.5 text-base font-extrabold">
                    {time(slot.start)}
                    <span className="text-xs font-semibold">{label}</span>
                  </span>
                </Button>
              ))}
            </div>
            {!slots.length && (
              <Alert color="gray">
                {work
                  ? 'Нет свободного времени. Выберите другую дату или длительность.'
                  : 'В этот день зал закрыт.'}
              </Alert>
            )}
          </div>
        </div>
      )}
      <BookingDialogs calendar={data} day={day} onRefresh={refresh} onSaved={setSuccess} />
    </section>
  )
}

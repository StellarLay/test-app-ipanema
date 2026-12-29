import { Alert, SegmentedControl } from '@mantine/core'
import { ScreenSkeleton } from '../../../components/skeletons'
import { time } from '@ipanema/contracts'
import { BookingDialogs } from '../../../components/booking/dialogs'
import { Status } from '../../../components/booking/details'
import { dayLabel, money, today } from '../../../libs/format'
import { useAccount } from './hooks/useAccount'

export const Account = () => {
  const { bookings, error, view, setView, showDetails, refresh } = useAccount()
  if (error) return <Alert color="red">{error.message}</Alert>
  if (!bookings) return <ScreenSkeleton page="account" />
  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight">Мои бронирования</h1>
      <SegmentedControl
        value={view}
        onChange={setView}
        className="mb-5"
        data={[
          { label: 'Предстоящие', value: 'upcoming' },
          { label: 'История', value: 'history' },
        ]}
      />
      {!bookings.length ? (
        <Alert>{view === 'upcoming' ? 'Пока нет предстоящих бронирований' : 'История пока пуста'}</Alert>
      ) : (
        <div className="grid gap-3">
          {bookings.map((booking) => (
            <button
              key={booking.id}
              onClick={() => showDetails(booking)}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-indigo-500"
            >
              <div>
                <p className="text-sm text-slate-500">{booking.companyName}</p>
                <h2 className="my-1 font-semibold">{booking.hallName}</h2>
                <span className="text-sm">
                  {dayLabel(booking.date)}
                  {booking.date.slice(0, 4) !== today().slice(0, 4) && ' ' + booking.date.slice(0, 4)}
                  {' · '}
                  {time(booking.start)}–{time(booking.end)}
                </span>
              </div>
              <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:flex-col sm:items-end">
                <Status booking={booking} />
                <b>{money(booking.total)}</b>
              </div>
            </button>
          ))}
        </div>
      )}
      <BookingDialogs onRefresh={refresh} />
    </section>
  )
}

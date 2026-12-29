import { useState } from 'react'
import { Alert, Loader } from '@mantine/core'
import useSWR from 'swr'
import { time, type Booking } from '@ipanema/contracts'
import { Details, Status } from '../../../components/booking/details'
import { dayLabel, money } from '../../../libs/format'

export function Account() {
  const { data, error, mutate } = useSWR<Booking[]>('/bookings')
  const [selected, setSelected] = useState<Booking>()
  return <section className="mx-auto max-w-3xl">
    <h1 className="mb-6 text-2xl font-semibold">Мои бронирования</h1>
    {error ? <Alert color="red">{error.message}</Alert> : !data ? <Loader /> :
      !data.length ? <Alert>Здесь появятся ваши бронирования во всех компаниях</Alert> :
      <div className="grid gap-3">
        {data.map(booking => <button key={booking.id} onClick={() => setSelected(booking)}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-teal-500">
          <div>
            <p className="text-sm text-slate-500">{booking.companyName}</p>
            <h2 className="my-1 font-semibold">{booking.hallName}</h2>
            <span className="text-sm">{dayLabel(booking.date)} · {time(booking.start)}–{time(booking.end)}</span>
          </div>
          <div className="grid justify-items-end gap-2"><Status booking={booking}/><b>{money(booking.total)}</b></div>
        </button>)}
      </div>}
    {selected && <Details booking={selected} onClose={() => setSelected(undefined)}
      onCancel={() => { setSelected(undefined); void mutate() }} />}
  </section>
}

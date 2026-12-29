import { useState } from 'react'
import { Alert, Badge, Button } from '@mantine/core'
import { ScreenSkeleton } from '../../../components/skeletons'
import useSWR from 'swr'
import { time, type Booking } from '@ipanema/contracts'
import { api } from '../../../libs/api'
import { dayLabel, isPast } from '../../../libs/format'

type Event = {
  id: string; payload: { type: string; booking: Booking }
  attempts: number; error: string | null; deliveredAt: string | null
}

export function Events({ companyId, refresh }: { companyId: string; refresh: () => void }) {
  const { data, error } = useSWR<Event[]>('/companies/' + companyId + '/events', { refreshInterval: 3000 })
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState<string>()
  async function send(booking: Booking, status: 'confirmed' | 'cancelled') {
    setSending(booking.id + status)
    try {
      await api('/crm/status', 'POST', {
        eventId: crypto.randomUUID(), companyId, bookingId: booking.id, version: booking.version, status,
      })
      setMessage('')
      refresh()
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setSending(undefined)
    }
  }
  if (error) return <Alert color="red">{error.message}</Alert>
  if (!data) return <ScreenSkeleton page="events" />
  return <section>
    <h2 className="text-xl font-semibold">Демонстрационная CRM</h2>
    <p className="my-3 text-sm text-slate-500">Последние 50 событий. Подтвердите или отмените бронь от имени CRM.</p>
    {message && <Alert color="red">{message}</Alert>}
    {!data.length && <Alert>Создайте бронь, чтобы увидеть первое событие</Alert>}
    <div className="grid gap-3">
      {data.map(({ id, payload: { booking, type }, attempts, error, deliveredAt }) => {
        const current = !data.some(item => item.payload.booking.id === booking.id &&
          item.payload.booking.version > booking.version)
        return <article key={id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4">
          <div>
            <b>{booking.hallName} · {dayLabel(booking.date)} · {time(booking.start)}</b>
            <p className="text-sm text-slate-500">{type} · версия {booking.version} · попыток {attempts}</p>
          </div>
          <Badge color={deliveredAt ? 'iris' : error ? 'red' : 'gray'}>
            {deliveredAt ? 'Доставлено' : error ?? 'В очереди'}
          </Badge>
          {current && deliveredAt && booking.status !== 'cancelled' && !isPast(booking.date, booking.start) &&
            <div className="flex gap-2">
            {booking.status === 'pending' && <Button size="xs" disabled={!!sending}
              loading={sending === booking.id + 'confirmed'} onClick={() => send(booking, 'confirmed')}>Подтвердить</Button>}
            <Button size="xs" color="red" variant="light" disabled={!!sending}
              loading={sending === booking.id + 'cancelled'} onClick={() => send(booking, 'cancelled')}>Отменить</Button>
          </div>}
        </article>
      })}
    </div>
  </section>
}

import { useState } from 'react'
import { Alert, Badge, Button, Modal } from '@mantine/core'
import { time, type Booking } from '@ipanema/contracts'
import { api } from '../../libs/api'
import { dayLabel, durationLabel, isPast, money, formatPhone } from '../../libs/format'
import { IconCalendarEvent, IconClock, IconPhone } from '@tabler/icons-react'

export function Status({ booking }: { booking: Booking }) {
  const labels = { pending: 'Ожидает подтверждения', confirmed: 'Подтверждена', cancelled: 'Отменена' }
  return <Badge variant="light" color={booking.status === 'cancelled' ? 'gray' : booking.status === 'pending' ? 'orange' : 'iris'}>
    {labels[booking.status]}
  </Badge>
}

export function Details({ booking, onClose, onCancel, onMove }: {
  booking: Booking
  onClose: () => void
  onCancel: () => void
  onMove?: () => void
}) {
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  async function cancel() {
    setLoading(true)
    try {
      await api('/companies/' + booking.companyId + '/bookings/' + booking.id, 'DELETE')
      onCancel()
    } catch (error) {
      setError((error as Error).message)
      setLoading(false)
    }
  }
  return <Modal opened onClose={onClose} centered title="Детали бронирования">
    <div className="grid gap-4">
      <Status booking={booking} />
      <div>
        <p className="text-sm text-slate-500">{booking.companyName}</p>
        <h2 className="text-2xl font-extrabold tracking-tight">{booking.hallName}</h2>
      </div>
      <div className="grid gap-2 text-sm font-medium">
        <p className="flex items-center gap-2"><IconCalendarEvent size={18}/>{dayLabel(booking.date)}</p>
        <p className="flex items-center gap-2"><IconClock size={18}/>
          {time(booking.start)}–{time(booking.end)} · {durationLabel(booking.end - booking.start)} · МСК
        </p>
        {onMove && <a className="flex items-center gap-2 text-indigo-700" href={'tel:' + booking.phone}>
          <IconPhone size={18}/>{formatPhone(booking.phone)}
        </a>}
      </div>
      <div className="rounded-xl bg-indigo-50 p-4 text-sm">
        {booking.parts.map(part => <div key={part.start} className="mb-2 flex justify-between gap-2">
          <span>{time(part.start)}–{time(part.end)} · {money(part.price * 100)}/ч</span>
          <span>{money(part.amount)}</span>
        </div>)}
        <div className="flex justify-between border-t border-indigo-100 pt-2 font-extrabold">
          <span>Итого</span><span>{money(booking.total)}</span>
        </div>
      </div>
      {error && <Alert color="red">{error}</Alert>}
      {booking.status !== 'cancelled' && !isPast(booking.date, booking.start) && (confirm ?
        <div className="grid gap-3">
          <p className="text-sm">Отменить бронь? Это время снова станет доступно для записи.</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={loading} variant="default" onClick={() => setConfirm(false)}>Назад</Button>
            <Button loading={loading} color="red" onClick={cancel}>Да, отменить бронь</Button>
          </div>
        </div> :
        <div className="flex flex-wrap gap-2">
          {onMove && <Button onClick={onMove}>Перенести</Button>}
          <Button variant="light" color="red" onClick={() => setConfirm(true)}>Отменить бронь</Button>
        </div>)}
    </div>
  </Modal>
}

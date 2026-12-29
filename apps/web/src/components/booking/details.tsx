import { useState } from 'react'
import { Alert, Badge, Button, Modal } from '@mantine/core'
import { time, type Booking } from '@ipanema/contracts'
import { api } from '../../libs/api'
import { dayLabel, isPast, money, formatPhone } from '../../libs/format'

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
      <h2 className="text-xl font-semibold">{booking.hallName}</h2>
      <p>{booking.companyName} · {dayLabel(booking.date)}</p>
      <p>{time(booking.start)}–{time(booking.end)} · {money(booking.total)}</p>
      {onMove && <p>{formatPhone(booking.phone)}</p>}
      {error && <Alert color="red">{error}</Alert>}
      {booking.status !== 'cancelled' && !isPast(booking.date, booking.start) && (confirm ?
        <Button loading={loading} color="red" onClick={cancel}>Да, отменить бронь</Button> :
        <div className="flex flex-wrap gap-2">
          {onMove && <Button onClick={onMove}>Перенести</Button>}
          <Button variant="light" color="red" onClick={() => setConfirm(true)}>Отменить бронь</Button>
        </div>)}
    </div>
  </Modal>
}

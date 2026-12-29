import { Alert, Badge, Button, Modal } from '@mantine/core'
import { time, type Booking } from '@ipanema/contracts'
import { dayLabel, durationLabel, formatPhone } from '../../libs/format'
import { IconCalendarEvent, IconClock, IconPhone } from '@tabler/icons-react'
import { useBookingDetails } from './hooks/useBookingDetails'
import { PriceBreakdown } from './ui/price-breakdown'
import type { DetailsProps } from './types'

export function Status({ booking }: { booking: Booking }) {
  const labels = { pending: 'Ожидает подтверждения', confirmed: 'Подтверждена', cancelled: 'Отменена' }
  return (
    <Badge
      variant="light"
      color={booking.status === 'cancelled' ? 'gray' : booking.status === 'pending' ? 'orange' : 'iris'}
    >
      {labels[booking.status]}
    </Badge>
  )
}

export function Details(props: DetailsProps) {
  const { booking, onClose, onMove } = props
  const { confirm, setConfirm, error, loading, canEdit, cancel } = useBookingDetails(props)
  return (
    <Modal opened onClose={onClose} centered title="Детали бронирования">
      <div className="grid gap-4">
        <Status booking={booking} />
        <div>
          <p className="text-sm text-slate-500">{booking.companyName}</p>
          <h2 className="text-2xl font-extrabold tracking-tight">{booking.hallName}</h2>
        </div>
        <div className="grid gap-2 text-sm font-medium">
          <p className="flex items-center gap-2">
            <IconCalendarEvent size={18} />
            {dayLabel(booking.date)}
          </p>
          <p className="flex items-center gap-2">
            <IconClock size={18} />
            {time(booking.start)}–{time(booking.end)} · {durationLabel(booking.end - booking.start)} · МСК
          </p>
          {onMove && (
            <a className="flex items-center gap-2 text-indigo-700" href={'tel:' + booking.phone}>
              <IconPhone size={18} />
              {formatPhone(booking.phone)}
            </a>
          )}
        </div>
        <PriceBreakdown price={booking} />
        {error && <Alert color="red">{error}</Alert>}
        {canEdit &&
          (confirm ? (
            <div className="grid gap-3">
              <p className="text-sm">Отменить бронь? Это время снова станет доступно для записи.</p>
              <div className="flex flex-wrap gap-2">
                <Button disabled={loading} variant="default" onClick={() => setConfirm(false)}>
                  Назад
                </Button>
                <Button loading={loading} color="red" onClick={cancel}>
                  Да, отменить бронь
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {onMove && <Button onClick={onMove}>Перенести</Button>}
              <Button variant="light" color="red" onClick={() => setConfirm(true)}>
                Отменить бронь
              </Button>
            </div>
          ))}
      </div>
    </Modal>
  )
}

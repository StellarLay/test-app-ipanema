import { Alert, Badge, Button, Checkbox, Modal, Select } from '@mantine/core'
import { paymentLabels, time, type Booking, type Payment } from '@ipanema/contracts'
import { dayLabel, durationLabel, formatPhone, visitsLabel } from '../../libs/format'
import { IconCalendarEvent, IconClock, IconPhone } from '@tabler/icons-react'
import { useBookingDetails } from './hooks/useBookingDetails'
import { PriceBreakdown } from './ui/price-breakdown'
import type { DetailsProps } from './types'

export const Status = ({ booking }: { booking: Booking }) => {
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

export const Details = (props: DetailsProps) => {
  const { booking, onClose, onMove } = props
  const {
    confirm,
    confirmCancel,
    setConfirmCancel,
    error,
    action,
    canEdit,
    cancel,
    series,
    setSeries,
    updatePayment,
  } = useBookingDetails(props)
  const canConfirm = !!props.onConfirmed && booking.status === 'pending'
  const payment = booking.payment ?? 'unpaid'
  return (
    <Modal opened onClose={onClose} centered title="Детали бронирования">
      <div className="grid gap-4">
        <Status booking={booking} />
        <div>
          <p className="text-sm text-slate-500">
            {booking.companyName} · {booking.locationName}
          </p>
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
        {booking.seriesId && booking.seriesSize && (
          <p className="text-sm font-semibold">Серия · {visitsLabel(booking.seriesSize)}</p>
        )}
        {props.onPayment ? (
          <Select
            label="Статус оплаты"
            value={payment}
            allowDeselect={false}
            disabled={!!action || confirmCancel}
            data={Object.entries(paymentLabels).map(([value, label]) => ({
              label,
              value,
              disabled:
                (value === 'refunded' && payment !== 'paid' && payment !== 'refunded') ||
                (value === 'paid' && booking.status === 'cancelled'),
            }))}
            onChange={(value) => value && updatePayment(value as Payment)}
          />
        ) : (
          <p className="text-sm font-semibold">{paymentLabels[payment]}</p>
        )}
        {error && <Alert color="red">{error}</Alert>}
        {canEdit &&
          (confirmCancel ? (
            <div className="grid gap-3">
              <p className="text-sm">Отменить бронь? Это время снова станет доступно для записи.</p>
              {booking.seriesId && (
                <Checkbox
                  label="Отменить все будущие встречи серии"
                  checked={series}
                  onChange={(event) => setSeries(event.currentTarget.checked)}
                />
              )}
              {payment === 'paid' && <Alert color="orange">Возврат оплаты отмечается отдельно.</Alert>}
              <div className="flex flex-wrap gap-2">
                <Button disabled={!!action} variant="default" onClick={() => setConfirmCancel(false)}>
                  Назад
                </Button>
                <Button loading={action === 'cancel'} color="red" onClick={cancel}>
                  Да, отменить бронь
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {canConfirm && (
                <Button fullWidth loading={action === 'confirm'} disabled={!!action} onClick={confirm}>
                  Подтвердить бронь
                </Button>
              )}
              {onMove && (
                <Button variant={canConfirm ? 'default' : 'filled'} disabled={!!action} onClick={onMove}>
                  Перенести
                </Button>
              )}
              <Button variant="light" color="red" disabled={!!action} onClick={() => setConfirmCancel(true)}>
                Отменить бронь
              </Button>
            </div>
          ))}
      </div>
    </Modal>
  )
}

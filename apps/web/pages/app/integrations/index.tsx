import { Alert, Badge, Button } from '@mantine/core'
import { ScreenSkeleton } from '../../../components/skeletons'
import { time } from '@ipanema/contracts'
import { dayLabel } from '../../../libs/format'
import { useEvents } from './hooks/useEvents'
import type { EventsProps } from './types'

export const Events = (props: EventsProps) => {
  const { events, error, message, sending, send } = useEvents(props)
  if (error) return <Alert color="red">{error.message}</Alert>
  if (!events) return <ScreenSkeleton page="events" />
  return (
    <section>
      <h2 className="text-xl font-semibold">Демонстрационная CRM</h2>
      <p className="my-3 text-sm text-slate-500">
        Последние 50 событий. Подтвердите или отмените бронь от имени CRM.
      </p>
      {message && <Alert color="red">{message}</Alert>}
      {!events.length && <Alert>Создайте бронь, чтобы увидеть первое событие</Alert>}
      <div className="grid gap-3">
        {events.map(({ id, payload: { booking, type }, attempts, error, deliveredAt, canChange }) => (
          <article
            key={id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-4"
          >
            <div>
              <b>
                {booking.hallName} · {dayLabel(booking.date)} · {time(booking.start)}
              </b>
              <p className="text-sm text-slate-500">
                {type} · версия {booking.version} · попыток {attempts}
              </p>
            </div>
            <Badge color={deliveredAt ? 'iris' : error ? 'red' : 'gray'}>
              {deliveredAt ? 'Доставлено' : (error ?? 'В очереди')}
            </Badge>
            {canChange && (
              <div className="flex gap-2">
                {booking.status === 'pending' && (
                  <Button
                    size="xs"
                    disabled={!!sending}
                    loading={sending === booking.id + 'confirmed'}
                    onClick={() => send(booking, 'confirmed')}
                  >
                    Подтвердить
                  </Button>
                )}
                <Button
                  size="xs"
                  color="red"
                  variant="light"
                  disabled={!!sending}
                  loading={sending === booking.id + 'cancelled'}
                  onClick={() => send(booking, 'cancelled')}
                >
                  Отменить
                </Button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}

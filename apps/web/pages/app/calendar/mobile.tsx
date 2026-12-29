import { Button } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { time } from '@ipanema/contracts'
import { useBookingActions } from '../../../components/booking/hooks/useBookingActions'
import { Status } from '../../../components/booking/details'
import { formatPhone, money } from '../../../libs/format'
import type { MobileScheduleProps } from './types'

export const MobileSchedule = ({ halls, bookings, freeSlots }: MobileScheduleProps) => {
  const { create, showDetails } = useBookingActions()
  return (
    <div className="grid gap-3 md:hidden">
      {halls.map((hall) => {
        const slots = freeSlots.filter((slot) => slot.hallId === hall.id)
        const items = bookings.filter((item) => item.hallId === hall.id).sort((a, b) => a.start - b.start)
        return (
          <article key={hall.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-extrabold">{hall.name}</h3>
                <p className="text-xs text-slate-500">{money(hall.price * 100)}/ч</p>
              </div>
              {slots.length ? (
                <Button
                  size="xs"
                  variant="light"
                  leftSection={<IconPlus size={16} />}
                  onClick={() => create(slots[0])}
                >
                  Забронировать
                </Button>
              ) : (
                <span className="text-xs text-slate-500">Нет свободного времени</span>
              )}
            </div>
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => showDetails(item)}
                className="mt-3 flex w-full flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-left"
              >
                <span className="text-sm font-bold">
                  {time(item.start)}–{time(item.end)}
                </span>
                <Status booking={item} />
                <span className="w-full text-xs">
                  {formatPhone(item.phone)} · {money(item.total)}
                </span>
              </button>
            ))}
          </article>
        )
      })}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { quote } from '@ipanema/contracts'
import { useBookingActions } from '../../../../components/booking/hooks/useBookingActions'
import type { SlotsProps } from '../types'

/** Выделение ограничено одним залом и непрерывной последовательностью свободных ячеек. */
export const useSlotRange = ({ hall, day, columns, free }: SlotsProps) => {
  const { create } = useBookingActions()
  const [range, setRange] = useState<{ anchor: number; last: number }>()
  const start = range ? Math.min(range.anchor, range.last) : -1
  const end = range ? Math.max(range.anchor, range.last) + 30 : -1
  const slot = { hallId: hall.id, date: day, start, end }
  const price = range ? quote(hall, slot) : undefined

  useEffect(() => {
    if (!range) return
    const reset = () => setRange(undefined)
    window.addEventListener('mouseup', reset)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('mouseup', reset)
      window.removeEventListener('blur', reset)
    }
  }, [range])

  const extend = (value: number) => {
    if (!range) return
    const from = Math.min(range.anchor, value)
    const to = Math.max(range.anchor, value)
    if (columns.every((item) => item < from || item > to || free.includes(item))) {
      setRange({ ...range, last: value })
    }
  }

  const finish = (value: number) => {
    if (range && start <= value && value < end) create(slot)
    setRange(undefined)
  }

  return {
    start,
    end,
    price,
    extend,
    finish,
    begin: (value: number) => setRange({ anchor: value, last: value }),
    select: (value: number) => create({ hallId: hall.id, start: value, end: value + 30 }),
  }
}

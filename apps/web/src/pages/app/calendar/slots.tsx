import { useEffect, useState } from 'react'
import { IconPlus } from '@tabler/icons-react'
import { quote, time, type Hall } from '@ipanema/contracts'
import { durationLabel, money } from '../../../libs/format'
import type { Selection } from '../../../components/booking'

type Props = {
  hall: Hall
  day: string
  columns: number[]
  free: number[]
  currentMinute: number
  onCreate: (slot: Selection) => void
}

export function Slots({ hall, day, columns, free, currentMinute, onCreate }: Props) {
  const [range, setRange] = useState<{ anchor: number; last: number }>()
  const start = range ? Math.min(range.anchor, range.last) : -1
  const end = range ? Math.max(range.anchor, range.last) + 30 : -1
  const slot = { hallId: hall.id, date: day, start, end }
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

  function extend(value: number) {
    if (!range) return
    const from = Math.min(range.anchor, value)
    const to = Math.max(range.anchor, value)
    if (columns.every(item => item < from || item > to || free.includes(item))) {
      setRange({ ...range, last: value })
    }
  }

  return <>
    {columns.map((value, index) => {
      const available = free.includes(value)
      const selected = start <= value && value < end
      return <button key={value} disabled={!available} aria-label={hall.name + ' ' + time(value)}
        title={available ? hall.name + ' · ' + time(value) : undefined}
        style={{ gridColumn: index + 2, gridRow: 1 }}
        className={'group relative flex select-none items-center justify-center border-r ' +
          (value % 60 ? 'border-slate-200 ' : 'border-slate-100 ') +
          (selected ? 'bg-indigo-100' : available ? 'hover:bg-indigo-100 focus-visible:bg-indigo-100' : 'bg-slate-100')}
        onMouseDown={event => {
          if (event.button === 0) setRange({ anchor: value, last: value })
        }}
        onMouseEnter={event => { if (event.buttons === 1) extend(value) }}
        onMouseUp={() => {
          if (range && selected) onCreate(slot)
          setRange(undefined)
        }}
        onClick={event => {
          if (event.detail === 0) onCreate({ hallId: hall.id, start: value, end: value + 30 })
        }}
        onDragStart={event => event.preventDefault()}>
        {available && !range && <IconPlus size={18} className="text-indigo-600 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />}
        {currentMinute >= value && currentMinute < value + 30 &&
          <span className="pointer-events-none absolute inset-y-0 z-5 w-0.5 bg-rose-400"
            style={{ left: (currentMinute - value) / 30 * 100 + '%' }} />}
      </button>
    })}
    {range && <span className="pointer-events-none z-5 flex items-center justify-center self-center rounded-lg bg-indigo-600 py-2 text-xs font-bold text-white"
      style={{ gridColumn: (start - columns[0]) / 30 + 2 + ' / span ' + (end - start) / 30, gridRow: 1 }}>
      {end - start >= 120 ? durationLabel(end - start) + ' · ' + money(quote(hall, slot).total) : durationLabel(end - start)}
    </span>}
  </>
}

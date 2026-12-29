import { IconPlus } from '@tabler/icons-react'
import { time } from '@ipanema/contracts'
import { durationLabel, money } from '../../../libs/format'
import { useSlotRange } from './hooks/useSlotRange'
import type { SlotsProps } from './types'

export const Slots = (props: SlotsProps) => {
  const { hall, columns, free, currentMinute } = props
  const { start, end, price, begin, extend, finish, select } = useSlotRange(props)
  return (
    <>
      {columns.map((value, index) => {
        const available = free.includes(value)
        const selected = start <= value && value < end
        return (
          <button
            key={value}
            disabled={!available}
            aria-label={hall.name + ' ' + time(value)}
            title={available ? hall.name + ' · ' + time(value) : undefined}
            style={{ gridColumn: index + 2, gridRow: 1 }}
            className={
              'group relative flex select-none items-center justify-center border-r ' +
              (value % 60 ? 'border-slate-200 ' : 'border-slate-100 ') +
              (selected
                ? 'bg-indigo-100'
                : available
                  ? 'hover:bg-indigo-100 focus-visible:bg-indigo-100'
                  : 'bg-slate-100')
            }
            onMouseDown={(event) => {
              if (event.button === 0) begin(value)
            }}
            onMouseEnter={(event) => {
              if (event.buttons === 1) extend(value)
            }}
            onMouseUp={() => finish(value)}
            onClick={(event) => {
              if (event.detail === 0) select(value)
            }}
            onDragStart={(event) => event.preventDefault()}
          >
            {available && !price && (
              <IconPlus
                size={18}
                className="text-indigo-600 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
              />
            )}
            {currentMinute >= value && currentMinute < value + 30 && (
              <span
                className="pointer-events-none absolute inset-y-0 z-5 w-0.5 bg-rose-400"
                style={{ left: ((currentMinute - value) / 30) * 100 + '%' }}
              />
            )}
          </button>
        )
      })}
      {price && (
        <span
          className="pointer-events-none z-5 flex items-center justify-center self-center rounded-lg bg-indigo-600 py-2 text-xs font-bold text-white"
          style={{ gridColumn: (start - columns[0]) / 30 + 2 + ' / span ' + (end - start) / 30, gridRow: 1 }}
        >
          {end - start >= 120
            ? durationLabel(end - start) + ' · ' + money(price.total)
            : durationLabel(end - start)}
        </span>
      )}
    </>
  )
}

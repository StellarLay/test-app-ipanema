import { ActionIcon, Button } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import { IconCalendarMonth, IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import { days } from '@ipanema/contracts'
import { today } from '../libs/format'

type Props = { day: string; onChange: (day: string) => void; publicView?: boolean }

export const DayPicker = ({ day, onChange, publicView = false }: Props) => {
  const change = (offset: number) => onChange(format(addDays(parseISO(day), offset), 'yyyy-MM-dd'))
  return (
    <div className="flex max-w-full flex-wrap items-center gap-1.5">
      <ActionIcon
        variant="default"
        size="lg"
        aria-label="Предыдущий день"
        disabled={publicView && day <= today()}
        onClick={() => change(-1)}
      >
        <IconChevronLeft size={17} />
      </ActionIcon>
      <DatePickerInput
        aria-label="Дата"
        value={day}
        minDate={publicView ? today() : undefined}
        className="w-36 sm:w-40"
        valueFormat="DD.MM.YYYY"
        leftSection={<IconCalendarMonth size={17} />}
        onChange={(value) => value && onChange(value)}
      />
      <ActionIcon variant="default" size="lg" aria-label="Следующий день" onClick={() => change(1)}>
        <IconChevronRight size={17} />
      </ActionIcon>
      {day !== today() && (
        <Button variant="subtle" size="xs" px={5} onClick={() => onChange(today())}>
          Сегодня
        </Button>
      )}
    </div>
  )
}

export const WeekStrip = ({ day, onChange, publicView = false }: Props) => {
  const monday = startOfWeek(parseISO(day), { weekStartsOn: 1 })
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
      {days.map((label, index) => {
        const current = addDays(monday, index)
        const value = format(current, 'yyyy-MM-dd')
        return (
          <button
            key={value}
            type="button"
            aria-pressed={value === day}
            aria-label={label + ' ' + value}
            disabled={publicView && value < today()}
            onClick={() => onChange(value)}
            className={
              'relative flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2 text-sm transition-colors sm:flex-row sm:gap-2 sm:py-3 ' +
              (value === day
                ? 'border-indigo-600 bg-[#5847e8] text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-600 enabled:hover:border-indigo-300 enabled:hover:bg-indigo-50 disabled:opacity-40')
            }
          >
            <span className="text-xs font-semibold">{label}</span>
            <span className="text-base font-extrabold">{current.getDate()}</span>
            {value === today() && (
              <span
                className={
                  'absolute top-1.5 right-1.5 size-1.5 rounded-full ' +
                  (value === day ? 'bg-white' : 'bg-indigo-500')
                }
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

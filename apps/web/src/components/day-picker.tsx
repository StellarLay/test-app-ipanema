import { ActionIcon, Button } from '@mantine/core'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { addDays, format, parseISO } from 'date-fns'
import { today } from '../libs/format'

export function DayPicker({ day, onChange, publicView = false }: {
  day: string; onChange: (day: string) => void; publicView?: boolean
}) {
  const change = (offset: number) => onChange(format(addDays(parseISO(day), offset), 'yyyy-MM-dd'))
  return <div className="flex flex-wrap items-center gap-2">
    <ActionIcon variant="default" size="lg" aria-label="Предыдущий день" disabled={publicView && day <= today()}
      onClick={() => change(-1)}><IconChevronLeft size={17} /></ActionIcon>
    <input type="date" aria-label="Дата" value={day} min={publicView ? today() : undefined}
      className="h-9 rounded-md border border-gray-300 bg-white px-2 text-sm font-medium"
      onChange={event => { if (event.target.value) onChange(event.target.value) }} />
    <ActionIcon variant="default" size="lg" aria-label="Следующий день" onClick={() => change(1)}>
      <IconChevronRight size={17} />
    </ActionIcon>
    <Button variant="subtle" size="sm" onClick={() => onChange(today())}>Сегодня</Button>
  </div>
}

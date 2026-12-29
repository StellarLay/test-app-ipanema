import { Button, Collapse, NumberInput, Select, TextInput } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconChevronDown, IconRepeat, IconTicket } from '@tabler/icons-react'
import { weeklyDates } from '@ipanema/contracts'
import { dayLabel, money, visitsLabel } from '../../../libs/format'
import type { useBookingForm } from '../hooks/useBookingForm'

type Props = {
  form: ReturnType<typeof useBookingForm>
  isAdmin: boolean
}

export const BookingOptions = ({ form, isAdmin }: Props) => {
  const [opened, { toggle }] = useDisclosure(false)
  const { discount, occurrences, setOccurrences, day, price } = form
  const dates = weeklyDates(day, occurrences)
  return (
    <>
      <button
        type="button"
        className="flex items-center justify-between text-sm font-bold text-indigo-700"
        aria-expanded={opened}
        onClick={toggle}
      >
        <span className="flex items-center gap-2">
          <IconTicket size={17} /> Скидка и повторение
        </span>
        <IconChevronDown size={17} className={opened ? 'rotate-180' : ''} />
      </button>
      <Collapse expanded={opened}>
        <div className="grid gap-3">
          <div className="flex items-end gap-2">
            <TextInput
              className="min-w-0 flex-1"
              label="Промокод"
              value={discount.code}
              disabled={discount.loading}
              onChange={(event) => discount.changeCode(event.currentTarget.value)}
            />
            <Button
              variant="light"
              onClick={discount.apply}
              disabled={!discount.code.trim()}
              loading={discount.loading}
            >
              Применить
            </Button>
          </div>
          {discount.error && <p className="text-sm text-red-600">{discount.error}</p>}
          {isAdmin && (
            <NumberInput
              label="Ручная скидка, %"
              min={0}
              max={100}
              allowDecimal={false}
              value={discount.discount?.code ? 0 : (discount.discount?.percent ?? 0)}
              disabled={discount.loading}
              onChange={(value) => discount.changePercent(Number(value))}
            />
          )}
          <Select
            label="Повторение"
            leftSection={<IconRepeat size={16} />}
            value={String(occurrences)}
            data={Array.from({ length: 12 }, (_, i) => ({
              value: String(i + 1),
              label: i ? 'Каждую неделю · ' + visitsLabel(i + 1) : 'Один раз',
            }))}
            allowDeselect={false}
            onChange={(value) => setOccurrences(Number(value))}
          />
          {occurrences > 1 && (
            <div className="rounded-xl bg-slate-50 p-3 text-sm">
              <p>
                С {dayLabel(day)} по {dayLabel(dates.at(-1)!)}
              </p>
              {price && <p className="mt-1 font-bold">За всю серию · {money(price.total * occurrences)}</p>}
              <p className="mt-1 text-slate-500">Если одна дата занята, серия не будет создана.</p>
            </div>
          )}
        </div>
      </Collapse>
    </>
  )
}

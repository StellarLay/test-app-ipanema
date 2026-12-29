import { Button } from '@mantine/core'
import { IconPencil, IconPlus } from '@tabler/icons-react'
import { days, time } from '@ipanema/contracts'
import { money } from '../../../libs/format'
import { Editor } from './editor'

import { useHalls } from './hooks/useHalls'
import type { HallsProps } from './types'

export const Halls = ({ calendar, refresh }: HallsProps) => {
  const { editing, create, edit, close, saved } = useHalls(refresh)
  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Залы и тарифы</h2>
        <Button leftSection={<IconPlus size={18} />} onClick={create}>
          Добавить зал
        </Button>
      </div>
      {!calendar.halls.length && (
        <div className="rounded-xl bg-white p-8 text-center">
          <h3 className="text-lg font-semibold">Добавьте первый зал</h3>
          <p className="my-3 text-sm text-slate-500">
            Укажите рабочие часы и стоимость аренды, чтобы открыть бронирование.
          </p>
          <Button onClick={create}>Настроить зал</Button>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {calendar.halls.map((hall) => (
          <article key={hall.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-semibold">{hall.name}</h3>
              <Button
                size="xs"
                variant="subtle"
                leftSection={<IconPencil size={14} />}
                onClick={() => edit(hall)}
              >
                Изменить
              </Button>
            </div>
            <p className="text-sm">
              {money(hall.price * 100)}/ч · {hall.rates.length} доп. тарифов
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {calendar.locations.find((item) => item.id === hall.locationId)?.name}
            </p>
            <div className="mt-3 flex flex-wrap gap-1">
              {hall.hours
                .slice()
                .sort((a, b) => a.day - b.day)
                .map((item) => (
                  <span
                    key={item.day}
                    title={time(item.start) + '–' + time(item.end)}
                    className="rounded bg-indigo-50 p-1.5 text-xs text-indigo-800"
                  >
                    {days[item.day - 1]}
                  </span>
                ))}
            </div>
          </article>
        ))}
      </div>
      {editing !== undefined && (
        <Editor
          hall={editing ?? undefined}
          locations={calendar.locations}
          companyId={calendar.company.id}
          onClose={close}
          onSave={saved}
        />
      )}
    </>
  )
}

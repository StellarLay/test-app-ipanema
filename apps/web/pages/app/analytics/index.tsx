import { Alert, Progress, Select, Table } from '@mantine/core'
import { DatePickerInput } from '@mantine/dates'
import type { Calendar, HallStats } from '@ipanema/contracts'
import { money, durationLabel } from '../../../libs/format'
import { ScreenSkeleton } from '../../../components/skeletons'
import { useAnalytics } from './hooks/useAnalytics'

const occupancy = (row: Pick<HallStats, 'capacityMinutes' | 'bookedMinutes'>) => {
  return row.capacityMinutes ? Math.round((row.bookedMinutes * 1000) / row.capacityMinutes) / 10 : 0
}

const Occupancy = ({ row }: { row: HallStats }) => {
  return (
    <div className="flex items-center gap-3">
      <Progress value={Math.min(100, occupancy(row))} className="flex-1 md:max-w-24" />
      <b>{occupancy(row)}%</b>
    </div>
  )
}

const hours = (row: HallStats) => {
  return (durationLabel(row.bookedMinutes) || '0 ч') + ' / ' + (durationLabel(row.capacityMinutes) || '0 ч')
}

export const Analytics = ({ calendar }: { calendar: Calendar }) => {
  const { from, to, setFrom, setTo, location, setLocation, rows, totals, error } = useAnalytics(
    calendar.company.id,
  )
  const placeName = (row: HallStats) => calendar.locations.find((place) => place.id === row.locationId)?.name
  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-2xl font-extrabold">Аналитика аренды</h2>
        <div className="flex flex-wrap gap-3">
          <DatePickerInput
            label="С"
            value={from}
            maxDate={to}
            valueFormat="DD.MM.YYYY"
            className="w-36"
            onChange={(value) => value && setFrom(value)}
          />
          <DatePickerInput
            label="По"
            value={to}
            minDate={from}
            valueFormat="DD.MM.YYYY"
            className="w-36"
            onChange={(value) => value && setTo(value)}
          />
          <Select
            label="Локация"
            placeholder="Все локации"
            clearable
            value={location}
            onChange={setLocation}
            data={calendar.locations.map((item) => ({ value: item.id, label: item.name }))}
          />
        </div>
      </div>
      {error ? (
        <Alert color="red">{error.message}</Alert>
      ) : !totals || !rows ? (
        <ScreenSkeleton page="analytics" />
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ['Выручка', money(totals.revenue)],
              ['К оплате', money(totals.outstanding)],
              ['Загрузка', occupancy(totals) + '%'],
              ['Бронирования', totals.count],
            ].map(([label, value], index) => (
              <div
                key={label}
                className={
                  'rounded-2xl p-4 sm:p-5 ' +
                  (index === 0 ? 'bg-[#5847e8] text-white' : 'border border-slate-200 bg-white')
                }
              >
                <p className="text-sm font-semibold opacity-80">{label}</p>
                <p className="mt-1 text-xl font-extrabold sm:text-2xl">{value}</p>
              </div>
            ))}
          </div>
          {!rows.length && <Alert>В этой локации пока нет залов.</Alert>}
          <div className="grid gap-3 md:hidden">
            {rows.map((row) => (
              <article
                key={row.hallId}
                className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <b>{row.name}</b>
                  <span className="text-slate-500">{placeName(row)}</span>
                </div>
                <Occupancy row={row} />
                <div className="flex justify-between gap-2 text-slate-500">
                  <span>Броней: {row.count}</span>
                  <span>{hours(row)}</span>
                </div>
                <div className="flex justify-between gap-2 border-t border-slate-100 pt-3">
                  <span>
                    Выручка · <b>{money(row.revenue)}</b>
                  </span>
                  <span>
                    К оплате · <b>{money(row.outstanding)}</b>
                  </span>
                </div>
              </article>
            ))}
          </div>
          <div className="hidden overflow-auto rounded-2xl border border-slate-200 bg-white p-5 md:block">
            <Table verticalSpacing="md" className="min-w-[700px]">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Зал</Table.Th>
                  <Table.Th>Броней</Table.Th>
                  <Table.Th>Занято</Table.Th>
                  <Table.Th>Загрузка</Table.Th>
                  <Table.Th>Выручка</Table.Th>
                  <Table.Th>К оплате</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {rows.map((row) => (
                  <Table.Tr key={row.hallId}>
                    <Table.Td>
                      <b>{row.name}</b>
                      <p className="text-xs text-slate-500">{placeName(row)}</p>
                    </Table.Td>
                    <Table.Td>{row.count}</Table.Td>
                    <Table.Td>{hours(row)}</Table.Td>
                    <Table.Td>
                      <Occupancy row={row} />
                    </Table.Td>
                    <Table.Td>{money(row.revenue)}</Table.Td>
                    <Table.Td>{money(row.outstanding)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </div>
          <p className="mt-4 text-sm text-slate-500">
            По датам аренды · Выручка учитывает оплаты за вычетом возвратов. Загрузка — доля занятого времени
            по текущему расписанию.
          </p>
        </>
      )}
    </section>
  )
}

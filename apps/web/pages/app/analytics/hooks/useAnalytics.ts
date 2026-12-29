import { useState } from 'react'
import useSWR from 'swr'
import { type HallStats } from '@ipanema/contracts'
import { today } from '../../../../libs/format'

export const useAnalytics = (companyId: string) => {
  const [from, setFrom] = useState(today())
  const [to, setTo] = useState(today())
  const [location, setLocation] = useState<string | null>(null)
  const { data, error } = useSWR<HallStats[]>(
    '/companies/' + companyId + '/analytics?from=' + from + '&to=' + to,
  )
  const rows = data
    ?.filter((item) => !location || item.locationId === location)
    .sort((a, b) => b.bookedMinutes - a.bookedMinutes)
  const totals = rows?.reduce(
    (sum, item) => ({
      revenue: sum.revenue + item.revenue,
      outstanding: sum.outstanding + item.outstanding,
      count: sum.count + item.count,
      bookedMinutes: sum.bookedMinutes + item.bookedMinutes,
      capacityMinutes: sum.capacityMinutes + item.capacityMinutes,
    }),
    { revenue: 0, outstanding: 0, count: 0, bookedMinutes: 0, capacityMinutes: 0 },
  )
  return { from, to, setFrom, setTo, location, setLocation, rows, totals, error }
}

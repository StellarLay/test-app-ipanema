import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import useSWR, { useSWRConfig } from 'swr'
import type { Calendar } from '@ipanema/contracts'
import { useSession } from '../../../../libs/session'
import { companyCalendarKey } from '../../../../libs/calendar'
import { today } from '../../../../libs/format'

export const useWorkspace = () => {
  const { session } = useSession()
  const { companyId = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const day = params.get('day') ?? today()
  const tab = params.get('tab') ?? 'calendar'
  const { data, error } = useSWR<Calendar>(companyCalendarKey(companyId, day))
  const { mutate } = useSWRConfig()
  const link = data ? location.origin + '/book/' + data.company.slug : ''

  /** Обновляем календарь, публичную страницу и события только текущей компании. */
  const refresh = () => {
    void mutate(
      (key) =>
        typeof key === 'string' &&
        (key.startsWith('/companies/' + companyId + '/') ||
          key.startsWith('/public/' + data?.company.slug + '?') ||
          key === '/bookings'),
    )
  }

  return {
    data,
    error,
    day,
    tab,
    companyId,
    link,
    refresh,
    companies: session?.companies.map((company) => ({ value: company.id, label: company.name })) ?? [],
    switchCompany: (value: string | null) => {
      if (value) navigate('/app/' + value)
    },
    createCompany: () => navigate('/app/setup'),
    changeTab: (value: string | null) => {
      if (value) setParams({ tab: value, day })
    },
    changeDay: (value: string) =>
      setParams((previous) => {
        const next = new URLSearchParams(previous)
        next.set('day', value)
        return next
      }),
  }
}

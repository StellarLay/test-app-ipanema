import { Alert, Button, CopyButton, Loader, Select, Tabs } from '@mantine/core'
import { IconCalendar, IconCopy, IconDoor, IconExternalLink, IconPlug } from '@tabler/icons-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import useSWR, { useSWRConfig } from 'swr'
import type { Calendar } from '@ipanema/contracts'
import { useSession } from '../../../libs/session'
import { today } from '../../../libs/format'
import { Schedule } from '../calendar'
import { Halls } from '../halls'
import { Events } from '../integrations'

export function Workspace() {
  const { session } = useSession()
  const { companyId } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const day = params.get('day') ?? today()
  const tab = params.get('tab') ?? 'calendar'
  const { data, error } = useSWR<Calendar>('/companies/' + companyId + '/calendar?day=' + day)
  const { mutate } = useSWRConfig()
  if (error) return <Alert color="red">{error.message}</Alert>
  if (!data) return <Loader />
  const link = location.origin + '/book/' + data.company.slug
  const refresh = () => void mutate(key => typeof key === 'string' &&
    (key.startsWith('/companies/' + companyId + '/') || key.startsWith('/public/' + data.company.slug) || key === '/bookings'))
  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Select aria-label="Компания" value={companyId} allowDeselect={false}
          data={session!.companies.map(company => ({ value: company.id, label: company.name }))}
          onChange={value => navigate('/app/' + value)} />
        <Button variant="subtle" onClick={() => navigate('/app/setup')}>+ Бизнес</Button>
      </div>
      <div className="flex gap-2">
        <CopyButton value={link}>{({ copied, copy }) =>
          <Button variant="default" leftSection={<IconCopy size={16}/>} onClick={copy}>
            {copied ? 'Скопировано' : 'Скопировать ссылку'}
          </Button>}</CopyButton>
        <Button component="a" href={link} target="_blank" variant="light" rightSection={<IconExternalLink size={16}/>}>
          Страница бронирования
        </Button>
      </div>
    </div>
    <Tabs value={tab} onChange={value => setParams({ tab: value!, day })}>
      <Tabs.List className="mb-6">
        <Tabs.Tab value="calendar" leftSection={<IconCalendar size={17}/>}>Календарь</Tabs.Tab>
        <Tabs.Tab value="halls" leftSection={<IconDoor size={17}/>}>Залы</Tabs.Tab>
        <Tabs.Tab value="events" leftSection={<IconPlug size={17}/>}>Интеграции</Tabs.Tab>
      </Tabs.List>
    </Tabs>
    {tab === 'calendar' && <Schedule calendar={data} day={day} onDay={day => setParams({ day })} refresh={refresh} />}
    {tab === 'halls' && <Halls calendar={data} refresh={refresh} />}
    {tab === 'events' && <Events companyId={data.company.id} refresh={refresh} />}
  </>
}

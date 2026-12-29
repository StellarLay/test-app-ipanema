import { Alert, Button, CopyButton, Menu, Select, Tabs } from '@mantine/core'
import { ScreenSkeleton } from '../../../components/skeletons'
import { IconCalendar, IconCopy, IconDoor, IconExternalLink, IconLink, IconPlug, IconPlus } from '@tabler/icons-react'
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
  const refresh = () => void mutate(key => typeof key === 'string' &&
    (key.startsWith('/companies/' + companyId + '/') || key.startsWith('/public/' + data?.company.slug) || key === '/bookings'))
  const link = data ? location.origin + '/book/' + data.company.slug : ''
  return <>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
      <div className="flex items-center gap-1">
        <Select aria-label="Компания" value={companyId} allowDeselect={false}
          data={session!.companies.map(company => ({ value: company.id, label: company.name }))}
          onChange={value => navigate('/app/' + value)} className="w-40 sm:w-44" />
        <Button variant="subtle" px="xs" leftSection={<IconPlus size={16}/>} onClick={() => navigate('/app/setup')}>Бизнес</Button>
      </div>
      <Tabs value={tab} variant="pills" onChange={value => setParams({ tab: value!, day })}
        className="order-last w-full sm:order-none sm:w-auto">
        <Tabs.List className="gap-1 max-sm:flex-nowrap max-sm:[&>button]:px-2 max-sm:[&>button]:text-xs">
          <Tabs.Tab value="calendar" leftSection={<IconCalendar size={17}/>}>Календарь</Tabs.Tab>
          <Tabs.Tab value="halls" leftSection={<IconDoor size={17}/>}>Залы</Tabs.Tab>
          <Tabs.Tab value="events" leftSection={<IconPlug size={17}/>}>Интеграции</Tabs.Tab>
        </Tabs.List>
      </Tabs>
      <Menu position="bottom-end">
        <Menu.Target>
          <Button variant="default" px="xs" disabled={!data} aria-label="Ссылка для клиентов">
            <IconLink size={17}/><span className="ml-2 hidden sm:inline">Ссылка для клиентов</span>
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <CopyButton value={link}>{({ copied, copy }) =>
            <Menu.Item leftSection={<IconCopy size={16}/>} onClick={copy}>
              {copied ? 'Скопировано' : 'Скопировать ссылку'}
            </Menu.Item>}</CopyButton>
          <Menu.Item component="a" href={link} target="_blank" rel="noopener" leftSection={<IconExternalLink size={16}/>}>
            Открыть страницу бронирования
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </div>
    {error ? <Alert color="red">{error.message}</Alert> : !data ? <ScreenSkeleton page={tab} /> : <>
      {tab === 'calendar' && <Schedule calendar={data} day={day} onDay={day => {
        params.set('day', day)
        setParams(params)
      }} refresh={refresh} />}
      {tab === 'halls' && <Halls calendar={data} refresh={refresh} />}
      {tab === 'events' && <Events companyId={data.company.id} refresh={refresh} />}
    </>}
  </>
}

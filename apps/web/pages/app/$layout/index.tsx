import { Alert, Button, CopyButton, Menu, Select, Tabs } from '@mantine/core'
import { Navigate, useLocation } from 'react-router-dom'
import { ScreenSkeleton } from '../../../components/skeletons'
import {
  IconCalendar,
  IconCopy,
  IconDoor,
  IconExternalLink,
  IconLink,
  IconPlug,
  IconPlus,
  IconChartBar,
  IconSettings,
} from '@tabler/icons-react'
import { useWorkspace } from './hooks/useWorkspace'
import { Schedule } from '../calendar'
import { Halls } from '../halls'
import { Events } from '../integrations'
import { RentalSettings } from '../settings'
import { Analytics } from '../analytics'

export const Workspace = () => {
  const { pathname, search } = useLocation()
  const {
    data,
    error,
    day,
    tab,
    company,
    link,
    refresh,
    companies,
    switchCompany,
    createCompany,
    changeTab,
    changeDay,
  } = useWorkspace()
  if (!company) return <Alert color="red">Компания не найдена или у вас нет доступа</Alert>
  const path = '/app/' + company.slug
  if (pathname !== path) return <Navigate to={path + search} replace />
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-1">
          <Select
            aria-label="Компания"
            value={company.slug}
            allowDeselect={false}
            data={companies}
            onChange={switchCompany}
            className="w-40 sm:w-44"
          />
          <Button variant="subtle" px="xs" leftSection={<IconPlus size={16} />} onClick={createCompany}>
            Бизнес
          </Button>
        </div>
        <Tabs
          value={tab}
          variant="pills"
          onChange={changeTab}
          className="order-last w-full sm:order-none sm:w-auto"
        >
          <Tabs.List className="gap-1 max-sm:[&>button]:px-2 max-sm:[&>button]:text-xs">
            <Tabs.Tab value="calendar" leftSection={<IconCalendar size={17} />}>
              Календарь
            </Tabs.Tab>
            <Tabs.Tab value="halls" leftSection={<IconDoor size={17} />}>
              Залы
            </Tabs.Tab>
            <Tabs.Tab value="events" leftSection={<IconPlug size={17} />}>
              Интеграции
            </Tabs.Tab>
            <Tabs.Tab value="analytics" leftSection={<IconChartBar size={17} />}>
              Аналитика
            </Tabs.Tab>
            <Tabs.Tab value="settings" leftSection={<IconSettings size={17} />}>
              Настройки
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>
        <Menu position="bottom-end">
          <Menu.Target>
            <Button variant="default" px="xs" disabled={!data} aria-label="Ссылка для клиентов">
              <IconLink size={17} />
              <span className="ml-2 hidden sm:inline">Ссылка для клиентов</span>
            </Button>
          </Menu.Target>
          <Menu.Dropdown>
            <CopyButton value={link}>
              {({ copied, copy }) => (
                <Menu.Item leftSection={<IconCopy size={16} />} onClick={copy}>
                  {copied ? 'Скопировано' : 'Скопировать ссылку'}
                </Menu.Item>
              )}
            </CopyButton>
            <Menu.Item
              component="a"
              href={link}
              target="_blank"
              rel="noopener"
              leftSection={<IconExternalLink size={16} />}
            >
              Открыть страницу бронирования
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>
      {error ? (
        <Alert color="red">{error.message}</Alert>
      ) : !data ? (
        <ScreenSkeleton page={tab} />
      ) : (
        <>
          {tab === 'calendar' && <Schedule calendar={data} day={day} onDay={changeDay} refresh={refresh} />}
          {tab === 'halls' && <Halls calendar={data} refresh={refresh} />}
          {tab === 'events' && <Events companyId={data.company.id} refresh={refresh} />}
          {tab === 'settings' && <RentalSettings calendar={data} refresh={refresh} />}
          {tab === 'analytics' && <Analytics calendar={data} />}
        </>
      )}
    </>
  )
}

import { Alert, Button, Loader, Menu } from '@mantine/core'
import { IconCalendar, IconChevronDown, IconLogout, IconSunHigh } from '@tabler/icons-react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSession } from '../../libs/session'
import { lazy, Suspense } from 'react'

const Auth = lazy(() => import('../auth').then(module => ({ default: module.Auth })))
const Setup = lazy(() => import('../app/setup').then(module => ({ default: module.Setup })))
const Workspace = lazy(() => import('../app/$layout').then(module => ({ default: module.Workspace })))
const PublicBooking = lazy(() => import('../public/[slug]').then(module => ({ default: module.PublicBooking })))
const Account = lazy(() => import('../account/bookings').then(module => ({ default: module.Account })))

export function App() {
  const { session, isLoading, error, logout } = useSession()
  const location = useLocation()
  if (isLoading) return <Loader className="mx-auto mt-16 block" />
  if (error) return <Alert color="red">{error.message}</Alert>
  const home = session?.companies.length ? '/app/' + session.companies[0].id : '/app/setup'
  const login = <Navigate to="/auth" state={{ from: location.pathname }} replace />
  return <>
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-17 max-w-[1500px] items-center justify-between px-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <span className="rounded-xl bg-teal-800 p-1.5 text-white"><IconSunHigh size={23} /></span>
          Ipanema
        </Link>
        {session ? <div className="flex items-center gap-3">
          <Link to="/account" aria-label="Мои бронирования" className="flex items-center gap-2 text-sm font-medium hover:text-teal-700">
            <IconCalendar size={18} /><span className="hidden sm:inline">Мои бронирования</span>
          </Link>
          <Menu position="bottom-end">
            <Menu.Target>
              <Button variant="light" size="sm" rightSection={<IconChevronDown size={16}/>}>
                <span className="hidden sm:inline">{session.phone}</span><span className="sm:hidden">Профиль</span>
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>{session.phone}</Menu.Label>
              <Menu.Item component={Link} to="/account">Мои бронирования</Menu.Item>
              <Menu.Item component={Link} to={home}>Управление залами</Menu.Item>
              <Menu.Item leftSection={<IconLogout size={16}/>} onClick={logout}>Выйти</Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </div> : <Button component={Link} to="/auth" state={{ from: location.pathname }} variant="light">Войти</Button>}
      </div>
    </header>
    <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-8 sm:py-8">
      <Suspense fallback={<Loader />}><Routes>
        <Route path="/" element={<Navigate to={session ? home : '/auth'} replace />} />
        <Route path="/auth" element={session ? <Navigate to={location.state?.from ?? home} replace /> : <Auth />} />
        <Route path="/book/:slug" element={<PublicBooking />} />
        <Route path="/app/setup" element={session ? <Setup /> : login} />
        <Route path="/app/:companyId" element={session ? <Workspace /> : login} />
        <Route path="/account" element={session ? <Account /> : login} />
        <Route path="*" element={<Alert>Страница не найдена</Alert>} />
      </Routes></Suspense>
    </main>
  </>
}

import { Provider } from '../../store'
import { Alert, Button, Menu, Skeleton } from '@mantine/core'
import { ScreenSkeleton } from '../../components/skeletons'
import { IconCalendar, IconChevronDown, IconLogout, IconSunHigh, IconUserCircle } from '@tabler/icons-react'
import { formatPhone } from '../../libs/format'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSession } from '../../libs/session'
import { lazy, Suspense } from 'react'

const Auth = lazy(() => import('../auth').then((module) => ({ default: module.Auth })))
const Setup = lazy(() => import('../app/setup').then((module) => ({ default: module.Setup })))
const Workspace = lazy(() => import('../app/$layout').then((module) => ({ default: module.Workspace })))
const PublicBooking = lazy(() =>
  import('../public/[slug]').then((module) => ({ default: module.PublicBooking })),
)
const Account = lazy(() => import('../account/bookings').then((module) => ({ default: module.Account })))

const container = 'mx-auto max-w-[1580px] px-4 sm:px-8'

export const App = () => {
  const { session, isLoading, error, logout } = useSession()
  const location = useLocation()
  const page = location.pathname.startsWith('/book/')
    ? 'public'
    : location.pathname.startsWith('/app/')
      ? 'calendar'
      : location.pathname === '/account'
        ? 'account'
        : 'auth'
  if (error) return <Alert color="red">{error.message}</Alert>
  const home = session?.companies.length ? '/app/' + session.companies[0].slug : '/app/setup'
  const login = <Navigate to="/auth" state={{ from: location.pathname + location.search }} replace />
  return (
    <>
      <header className="bg-[#171b36] text-white">
        <div className={container + ' flex h-17 items-center justify-between'}>
          <Link to="/" className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
            <span className="rounded-xl bg-indigo-500 p-1.5 text-white">
              <IconSunHigh size={23} />
            </span>
            Ipanema
          </Link>
          {isLoading ? (
            <Skeleton width={140} height={32} />
          ) : session ? (
            <div className="flex items-center gap-2 sm:gap-7">
              <Link
                to="/account"
                aria-label="Мои бронирования"
                className="flex items-center gap-2 text-sm font-semibold text-indigo-100 hover:text-white"
              >
                <IconCalendar size={18} />
                <span className="hidden sm:inline">Мои бронирования</span>
              </Link>
              <Menu position="bottom-end">
                <Menu.Target>
                  <Button
                    variant="subtle"
                    color="white"
                    size="sm"
                    px="xs"
                    leftSection={<IconUserCircle size={20} />}
                    rightSection={<IconChevronDown size={16} />}
                  >
                    <span className="hidden sm:inline">{formatPhone(session.phone)}</span>
                    <span className="sm:hidden">Профиль</span>
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Label>{formatPhone(session.phone)}</Menu.Label>
                  <Menu.Item component={Link} to="/account">
                    Мои бронирования
                  </Menu.Item>
                  <Menu.Item component={Link} to={home}>
                    Управление залами
                  </Menu.Item>
                  <Menu.Item leftSection={<IconLogout size={16} />} onClick={logout}>
                    Выйти
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </div>
          ) : (
            location.pathname !== '/auth' && (
              <Button
                component={Link}
                to="/auth"
                state={{ from: location.pathname + location.search }}
                variant="white"
              >
                Войти
              </Button>
            )
          )}
        </div>
      </header>
      <main className={container + ' py-5 sm:py-6'}>
        {isLoading ? (
          <ScreenSkeleton page={page} />
        ) : (
          <Suspense fallback={<ScreenSkeleton page={page} />}>
            <Provider key={location.pathname + location.search}>
              <Routes>
                <Route path="/" element={<Navigate to={session ? home : '/auth'} replace />} />
                <Route
                  path="/auth"
                  element={session ? <Navigate to={location.state?.from ?? home} replace /> : <Auth />}
                />
                <Route path="/book/:slug" element={<PublicBooking />} />
                <Route path="/app/setup" element={session ? <Setup /> : login} />
                <Route path="/app/:slug" element={session ? <Workspace /> : login} />
                <Route path="/account" element={session ? <Account /> : login} />
                <Route path="*" element={<Alert>Страница не найдена</Alert>} />
              </Routes>
            </Provider>
          </Suspense>
        )}
      </main>
    </>
  )
}

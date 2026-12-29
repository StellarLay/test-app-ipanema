import { Alert, Button } from '@mantine/core'
import { IconBuildingStore, IconUser } from '@tabler/icons-react'
import { Login } from './ui/login'
import { useDemoLogin } from './hooks/useDemoLogin'

export const Auth = () => {
  const { enabled, loading, error, openDemo } = useDemoLogin()
  return (
    <section className="mx-auto my-6 grid max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl shadow-indigo-950/5 md:my-12 md:grid-cols-2">
      <div className="studio-photo flex min-h-40 flex-col justify-end px-7 py-8 text-white md:min-h-[530px] md:p-12">
        <h1 className="max-w-sm text-3xl font-extrabold tracking-tight md:text-5xl">Аренда залов</h1>
        <p className="mt-3 max-w-sm text-sm font-medium leading-relaxed text-white/85 md:text-base">
          Бронируйте время для занятий и управляйте расписанием своей студии.
        </p>
      </div>
      <div className="self-center px-6 py-9 md:px-12">
        <h2 className="mb-2 text-2xl font-extrabold tracking-tight md:text-3xl">Вход по телефону</h2>
        <p className="mb-7 text-sm text-slate-500">При первом входе создадим ваш аккаунт.</p>
        <Login />
        {enabled && (
          <div className="mt-6 border-t border-slate-200 pt-5">
            <p className="mb-3 text-sm font-bold text-slate-600">Посмотреть демо</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="light"
                leftSection={<IconBuildingStore size={17} />}
                px="xs"
                disabled={!!loading}
                loading={loading === 'admin'}
                onClick={() => openDemo('admin')}
              >
                Администратор
              </Button>
              <Button
                variant="light"
                leftSection={<IconUser size={17} />}
                px="xs"
                disabled={!!loading}
                loading={loading === 'client'}
                onClick={() => openDemo('client')}
              >
                Клиент
              </Button>
            </div>
            {error && (
              <Alert color="red" className="mt-2">
                {error}
              </Alert>
            )}
          </div>
        )}
      </div>
    </section>
  )
}

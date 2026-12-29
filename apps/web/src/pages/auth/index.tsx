import { Alert, Button, Input, PinInput } from '@mantine/core'
import { IconArrowRight, IconBuildingStore, IconUser } from '@tabler/icons-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useSWR from 'swr'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { login } from '@ipanema/contracts'
import { useSession } from '../../libs/session'
import { api } from '../../libs/api'
import { PhoneInput } from '../../components/phone-input'

export function Login() {
  const { refresh } = useSession()
  const { control, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(login),
    defaultValues: { phone: '7', code: '0000' },
  })
  return <form className="grid gap-5" onSubmit={handleSubmit(async values => {
    try {
      await api('/auth', 'POST', values)
      await refresh()
    } catch (error) {
      setError('root', { message: (error as Error).message })
    }
  })}>
    <Controller name="phone" control={control} render={({ field }) =>
      <PhoneInput label="Номер телефона" autoComplete="tel" inputRef={field.ref}
        value={field.value} onChange={field.onChange} onBlur={field.onBlur} error={errors.phone?.message} />} />
    <Controller name="code" control={control} render={({ field }) =>
      <Input.Wrapper label="Код подтверждения" error={errors.code && 'Введите код 0000'}>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <PinInput type="number" value={field.value} onChange={field.onChange} length={4} size="md"
            oneTimeCode getInputProps={index => ({ 'aria-label': 'Цифра кода ' + (index + 1) })} />
          <span className="text-xs font-medium text-slate-500">Тестовый код 0000</span>
        </div>
      </Input.Wrapper>} />
    {errors.root && <Alert color="red">{errors.root.message}</Alert>}
    <Button size="md" type="submit" loading={isSubmitting} rightSection={<IconArrowRight size={18}/>}>Войти</Button>
  </form>
}

export function Auth() {
  const { data } = useSWR<{ enabled: boolean }>('/demo')
  const { refresh } = useSession()
  const navigate = useNavigate()
  const [loading, setLoading] = useState('')
  const [error, setError] = useState('')
  async function openDemo(role: 'admin' | 'client') {
    setLoading(role)
    try {
      await api('/auth', 'POST', { phone: role === 'admin' ? '79000000001' : '79000000002', code: '0000' })
      await refresh()
      if (role === 'client') navigate('/account', { replace: true })
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setLoading('')
    }
  }
  return <section className="mx-auto my-6 grid max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl shadow-indigo-950/5 md:my-12 md:grid-cols-2">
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
      {data?.enabled && <div className="mt-6 border-t border-slate-200 pt-5">
        <p className="mb-3 text-sm font-bold text-slate-600">Посмотреть демо</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="light" leftSection={<IconBuildingStore size={17}/>} px="xs" disabled={!!loading}
            loading={loading === 'admin'} onClick={() => openDemo('admin')}>Администратор</Button>
          <Button variant="light" leftSection={<IconUser size={17}/>} px="xs" disabled={!!loading}
            loading={loading === 'client'} onClick={() => openDemo('client')}>Клиент</Button>
        </div>
        {error && <Alert color="red" className="mt-2">{error}</Alert>}
      </div>}
    </div>
  </section>
}

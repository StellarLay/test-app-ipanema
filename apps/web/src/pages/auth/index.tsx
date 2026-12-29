import { Button, TextInput, Alert } from '@mantine/core'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { login } from '@ipanema/contracts'
import { useSession } from '../../libs/session'
import { api } from '../../libs/api'

export function Login() {
  const { refresh } = useSession()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(login),
  })
  return <form className="grid gap-4" onSubmit={handleSubmit(async values => {
    try {
      await api('/auth', 'POST', values)
      await refresh()
    } catch (error) {
      setError('root', { message: (error as Error).message })
    }
  })}>
    <TextInput label="Номер телефона" type="tel" placeholder="+7 900 000-00-01" autoComplete="tel"
      {...register('phone')} error={errors.phone?.message} />
    <TextInput label="Код подтверждения" description="Для тестового входа введите 0000"
      inputMode="numeric" maxLength={4} {...register('code')} error={errors.code && 'Введите код 0000'} />
    {errors.root && <Alert color="red">{errors.root.message}</Alert>}
    <Button type="submit" loading={isSubmitting}>Войти</Button>
  </form>
}

export function Auth() {
  return <div className="mx-auto mt-12 max-w-md rounded-2xl bg-white p-7 shadow-sm">
    <h1 className="mb-1 text-2xl font-semibold">Вход по телефону</h1>
    <p className="mb-6 text-sm text-slate-500">Управляйте залами или бронируйте время для занятий.</p>
    <Login />
  </div>
}

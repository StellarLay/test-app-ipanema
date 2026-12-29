import { Alert, Button, TextInput } from '@mantine/core'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { companyInput, type Company } from '@ipanema/contracts'
import { api } from '../../../libs/api'
import { useSession } from '../../../libs/session'

export function Setup() {
  const navigate = useNavigate()
  const { refresh } = useSession()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(companyInput),
  })
  return <form className="mx-auto mt-10 grid max-w-md gap-5 rounded-2xl bg-white p-7 shadow-sm"
    onSubmit={handleSubmit(async values => {
      try {
        const company = await api<Company>('/companies', 'POST', values)
        await refresh()
        navigate('/app/' + company.id + '?tab=halls')
      } catch (error) {
        setError('root', { message: (error as Error).message })
      }
    })}>
    <h1 className="text-2xl font-semibold">Создайте бизнес</h1>
    <TextInput label="Название компании" placeholder="Например, Студия ритма" {...register('name')}
      error={errors.name && 'Введите название до 100 символов'} />
    {errors.root && <Alert color="red">{errors.root.message}</Alert>}
    <Button loading={isSubmitting} type="submit">Перейти к настройке залов</Button>
  </form>
}

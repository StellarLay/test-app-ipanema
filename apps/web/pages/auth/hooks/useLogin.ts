import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { login } from '@ipanema/contracts'
import { useSession } from '../../../libs/session'
import { signIn } from '../api'

export const useLogin = () => {
  const { refresh } = useSession()
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(login),
    defaultValues: { phone: '7', code: '0000' },
  })
  const submit = handleSubmit(async (values) => {
    try {
      await signIn(values.phone, values.code)
      await refresh()
    } catch (error) {
      setError('root', { message: (error as Error).message })
    }
  })
  return { control, submit, errors, isSubmitting }
}

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { companyInput, type Company } from '@ipanema/contracts'
import { api } from '../../../../libs/api'
import { useSession } from '../../../../libs/session'

export const useSetup = () => {
  const navigate = useNavigate()
  const { refresh } = useSession()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(companyInput),
  })

  const submit = handleSubmit(async (values) => {
    try {
      const company = await api<Company>('/companies', 'POST', values)
      await refresh()
      navigate('/app/' + company.slug + '?tab=halls')
    } catch (error) {
      setError('root', { message: (error as Error).message })
    }
  })
  return { register, submit, errors, isSubmitting }
}

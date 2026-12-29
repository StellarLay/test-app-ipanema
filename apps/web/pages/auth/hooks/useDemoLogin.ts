import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import useSWR from 'swr'
import { useSession } from '../../../libs/session'
import { demoKey, signIn } from '../api'

const phones = { admin: '79000000001', client: '79000000002' }

export const useDemoLogin = () => {
  const { data } = useSWR<{ enabled: boolean }>(demoKey)
  const { refresh } = useSession()
  const navigate = useNavigate()
  const [loading, setLoading] = useState<keyof typeof phones>()
  const [error, setError] = useState('')

  const openDemo = async (role: keyof typeof phones) => {
    setLoading(role)
    try {
      await signIn(phones[role], '0000')
      await refresh()
      if (role === 'client') navigate('/account', { replace: true })
    } catch (error) {
      setError((error as Error).message)
    } finally {
      setLoading(undefined)
    }
  }
  return { enabled: data?.enabled, loading, error, openDemo }
}

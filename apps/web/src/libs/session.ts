import useSWR from 'swr'
import type { Session } from '@ipanema/contracts'
import { ApiError, api } from './api'

export function useSession() {
  const { data, error, isLoading, mutate } = useSWR<Session | null, ApiError>('/session')
  const refresh = () => mutate()
  async function logout() {
    await api('/session', 'DELETE')
    location.assign('/')
  }
  return { session: data, isLoading, error, refresh, logout }
}

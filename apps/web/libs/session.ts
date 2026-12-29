import useSWR from 'swr'
import type { Session } from '@ipanema/contracts'
import { ApiError, api } from './api'

/** Общий ключ SWR позволяет обновить шапку и форму бронирования после входа без перезагрузки. */
export const useSession = () => {
  const { data, error, isLoading, mutate } = useSWR<Session | null, ApiError>('/session')
  const refresh = () => mutate()
  const logout = async () => {
    await api('/session', 'DELETE')
    location.assign('/')
  }
  return { session: data, isLoading, error, refresh, logout }
}

import type { Hall, HallInput } from '@ipanema/contracts'
import { api } from '../../../../libs/api'

export const saveHall = (companyId: string, values: HallInput, hallId?: string) => {
  const path = '/companies/' + companyId + '/halls'
  return hallId ? api<Hall>(path + '/' + hallId, 'PUT', values) : api<Hall>(path, 'POST', values)
}

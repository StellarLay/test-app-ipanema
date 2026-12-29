import type { Location, Promo } from '@ipanema/contracts'
import { api } from '../../../../libs/api'

export const promoKey = (companyId: string) => '/companies/' + companyId + '/promos'

export const saveLocation = (companyId: string, value: Omit<Location, 'id'>, id?: string) => {
  const path = '/companies/' + companyId + '/locations'
  return id ? api(path + '/' + id, 'PATCH', value) : api(path, 'POST', value)
}

export const savePromo = (companyId: string, value: Omit<Promo, 'id'>, id?: string) => {
  const path = promoKey(companyId)
  return id ? api(path + '/' + id, 'PATCH', value) : api(path, 'POST', value)
}

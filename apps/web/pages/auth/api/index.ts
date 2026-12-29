import { api } from '../../../libs/api'

export const demoKey = '/demo'

export function signIn(phone: string, code: string) {
  return api('/auth', 'POST', { phone, code })
}

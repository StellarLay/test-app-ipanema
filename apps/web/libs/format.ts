import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'

export const money = (kopecks: number) => (kopecks / 100).toLocaleString('ru-RU') + ' ₽'
export const visitsLabel = (count: number) => count + (count >= 2 && count <= 4 ? ' встречи' : ' встреч')
export const durationLabel = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  return [hours && hours + ' ч', minutes % 60 && (minutes % 60) + ' мин'].filter(Boolean).join(' ')
}
export const formatPhone = (phone: string) =>
  phone.replace(/^(\+7)(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 ($2) $3-$4-$5')
export const dayLabel = (day: string) => format(parseISO(day), 'd MMMM, EEEE', { locale: ru })
export const today = () => new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10)
export const now = () => {
  const time = new Date(Date.now() + 3 * 3600000)
  return time.getUTCHours() * 60 + time.getUTCMinutes()
}
export const isPast = (day: string, start: number) => day < today() || (day === today() && start <= now())

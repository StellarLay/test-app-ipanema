import { weekday, type Calendar, type Slot } from '@ipanema/contracts'
import { isPast } from '../../libs/format'

/**
 * Возвращает допустимые окончания для заданного начала. При переносе исключаем
 * исходную бронь, чтобы клиент мог сдвинуть её в пределах прежнего интервала.
 */
export const availableEnds = (calendar: Calendar, slot: Slot, exclude?: string) => {
  const hours = calendar.halls
    .find((hall) => hall.id === slot.hallId)
    ?.hours.find((item) => item.day === weekday(slot.date))
  if (!hours || slot.start < hours.start || isPast(slot.date, slot.start)) return []
  const ends = []
  for (let end = slot.start + 30; end <= hours.end; end += 30) {
    if (
      calendar.busy.some(
        (item) =>
          item.hallId === slot.hallId && item.id !== exclude && item.start < end && item.end > slot.start,
      )
    )
      break
    ends.push(end)
  }
  return ends
}

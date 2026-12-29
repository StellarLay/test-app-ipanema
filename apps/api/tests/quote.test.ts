import { expect, test } from 'vitest'
import { hallInput, quote } from '@ipanema/contracts'

const hall = {
  name: 'Зал', price: 1000, hours: [{ day: 1, start: 540, end: 1320 }],
  rates: [
    { days: [1], start: 1080, end: 1320, minDuration: 30, price: 1800 },
    { days: [1], start: 1080, end: 1320, minDuration: 120, price: 1600 },
  ],
}
const slot = { date: '2030-01-07', start: 1050, end: 1170, hallId: crypto.randomUUID() }

test('Порог длительности применяется ко всей брони, сумма в копейках', () => {
  const result = quote(hall, slot)
  expect(result.total).toBe(290000)
  expect(result.parts.map(part => part.amount)).toEqual([50000, 240000])
  expect(quote(hall, { ...slot, end: 1110 }).total).toBe(140000)
  expect(quote(hall, { ...slot, date: '2030-01-08' }).total).toBe(200000)
})

test('Конфликт тарифов с одинаковым порогом отклоняется', () => {
  expect(hallInput.safeParse(hall).success).toBe(true)
  expect(hallInput.safeParse({ ...hall, rates: [...hall.rates, hall.rates[0]] }).success).toBe(false)
})

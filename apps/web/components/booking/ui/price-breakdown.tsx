import { time, type Quote } from '@ipanema/contracts'
import { durationLabel, money } from '../../../libs/format'

export const PriceBreakdown = ({ price, duration }: { price: Quote; duration?: number }) => {
  return (
    <div className="rounded-xl bg-indigo-50 p-4 text-sm text-indigo-950">
      {price.parts.map((part) => (
        <div key={part.start} className="mb-2 flex justify-between gap-2">
          <span>
            {time(part.start)}–{time(part.end)} · {money(part.price * 100)}/ч
          </span>
          <span>{money(part.amount)}</span>
        </div>
      ))}
      {price.discount && (
        <div className="flex justify-between font-semibold text-teal-700">
          <span>
            {price.discount.code || 'Скидка'} · {price.discount.percent}%
          </span>
          <span>−{money(price.discount.amount)}</span>
        </div>
      )}
      <div className="mt-3 flex items-center justify-between border-t border-indigo-100 pt-3 font-semibold">
        <span>Итого{duration ? ' за ' + durationLabel(duration) : ''}</span>
        <span className="text-xl">{money(price.total)}</span>
      </div>
    </div>
  )
}

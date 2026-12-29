import { useState } from 'react'
import { promoCode, type Discount } from '@ipanema/contracts'
import { getPromo } from '../api'

/** Проверяем промокод до подтверждения. При записи сервер повторно проверяет его доступность и ставку. */
export const useDiscount = (companyId: string) => {
  const [code, setCode] = useState('')
  const [discount, setDiscount] = useState<Discount>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const apply = async () => {
    const value = promoCode.safeParse(code)
    if (!value.success) {
      setError('Введите от 2 до 24 латинских букв, цифр, дефисов или подчёркиваний')
      return
    }
    setLoading(true)
    try {
      setDiscount(await getPromo(companyId, value.data))
      setError('')
    } catch (error) {
      setDiscount(undefined)
      setError((error as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return {
    code,
    discount,
    error,
    loading,
    apply,
    changeCode: (value: string) => {
      setCode(value.toUpperCase())
      setError('')
      setDiscount(undefined)
    },
    changePercent: (value: number) => {
      setCode('')
      setError('')
      setDiscount(value > 0 ? { percent: value } : undefined)
    },
  }
}

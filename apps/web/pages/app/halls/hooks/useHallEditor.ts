import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { days, hallInput, type HallInput } from '@ipanema/contracts'
import { saveHall } from '../api'
import type { EditorProps } from '../types'

const week = days.map((_, index) => index + 1)

export const useHallEditor = ({ hall, locations, companyId, onSave }: EditorProps) => {
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<HallInput>({
    resolver: zodResolver(hallInput),
    defaultValues: hall ?? {
      name: '',
      locationId: locations[0]?.id,
      price: 1000,
      hours: week.map((day) => ({ day, start: 540, end: 1320 })),
      rates: [],
    },
  })
  const rates = useFieldArray({ control, name: 'rates' })
  const submit = handleSubmit(async (values) => {
    try {
      await saveHall(companyId, values, hall?.id)
      onSave()
    } catch (error) {
      setError('root', { message: (error as Error).message })
    }
  })

  return {
    control,
    register,
    submit,
    errors,
    isSubmitting,
    week,
    rates,
    addRate: () => rates.append({ days: week, start: 1080, end: 1320, minDuration: 30, price: 1500 }),
  }
}

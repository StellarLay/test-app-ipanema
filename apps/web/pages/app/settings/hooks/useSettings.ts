import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import useSWR from 'swr'
import { locationInput, promoInput, type Promo } from '@ipanema/contracts'
import { promoKey, saveLocation, savePromo } from '../api'
import type { Editor, SettingsProps } from '../types'

export const useSettings = ({ calendar, refresh }: SettingsProps) => {
  const companyId = calendar.company.id
  const { data: promos, error, mutate } = useSWR<Promo[]>(promoKey(companyId))
  const [editor, setEditor] = useState<Editor>()
  const [message, setMessage] = useState('')
  const locationForm = useForm({ resolver: zodResolver(locationInput) })
  const promoForm = useForm({ resolver: zodResolver(promoInput) })

  const open = (value: Editor) => {
    setMessage('')
    if (value.kind === 'location') locationForm.reset(value.item ?? { name: '', address: '' })
    else promoForm.reset(value.item ?? { code: '', percent: 10, active: true })
    setEditor(value)
  }

  const save = async (operation: Promise<unknown>) => {
    try {
      await operation
      setEditor(undefined)
      refresh()
      void mutate()
    } catch (error) {
      setMessage((error as Error).message)
    }
  }

  return {
    promos,
    error,
    message,
    editor,
    open,
    close: () => setEditor(undefined),
    locationForm,
    promoForm,
    submitLocation: locationForm.handleSubmit((values) =>
      save(saveLocation(companyId, values, editor?.item?.id)),
    ),
    submitPromo: promoForm.handleSubmit((values) => save(savePromo(companyId, values, editor?.item?.id))),
  }
}

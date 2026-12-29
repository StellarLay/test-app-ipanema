import { useState } from 'react'
import type { Hall } from '@ipanema/contracts'

export const useHalls = (refresh: () => void) => {
  const [editing, setEditing] = useState<Hall | null>()
  const close = () => setEditing(undefined)
  return {
    editing,
    close,
    create: () => setEditing(null),
    edit: (hall: Hall) => setEditing(hall),
    saved: () => {
      close()
      refresh()
    },
  }
}

import type { Calendar, Hall, Location } from '@ipanema/contracts'

export type HallsProps = { calendar: Calendar; refresh: () => void }
export type EditorProps = {
  hall?: Hall
  locations: Location[]
  companyId: string
  onClose: () => void
  onSave: () => void
}

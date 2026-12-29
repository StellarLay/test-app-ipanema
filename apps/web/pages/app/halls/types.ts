import type { Calendar, Hall } from '@ipanema/contracts'

export type HallsProps = { calendar: Calendar; refresh: () => void }
export type EditorProps = { hall?: Hall; companyId: string; onClose: () => void; onSave: () => void }

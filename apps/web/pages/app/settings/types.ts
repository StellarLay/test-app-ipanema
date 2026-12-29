import type { Calendar, Location, Promo } from '@ipanema/contracts'
export type SettingsProps = { calendar: Calendar; refresh: () => void }
export type Editor = { kind: 'location'; item?: Location } | { kind: 'promo'; item?: Promo }

import { atom } from 'jotai'
import type { BookingDialog } from '../../components/booking/types'

/** В один момент открыт либо просмотр брони, либо форма создания/переноса. */
export const bookingDialogAtom = atom<BookingDialog | null>(null)

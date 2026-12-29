import type { Booking } from '@ipanema/contracts'
import { bookingDialogAtom, useSetAtom } from '../../../store'
import type { Selection } from '../types'

/** Календарь, карточки залов и личный кабинет открывают одну общую форму. */
export const useBookingActions = () => {
  const setDialog = useSetAtom(bookingDialogAtom)
  return {
    showDetails: (booking: Booking) => setDialog({ kind: 'details', booking }),
    create: (selection: Selection) => setDialog({ kind: 'create', selection }),
  }
}

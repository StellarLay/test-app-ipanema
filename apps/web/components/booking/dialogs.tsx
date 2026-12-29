import { bookingDialogAtom, useAtom } from '../../store'
import { Details } from './details'
import { BookingDrawer } from './index'
import type { BookingDialogsProps } from './types'

export const BookingDialogs = ({
  calendar,
  day,
  isAdmin = false,
  onRefresh,
  onSaved,
  onCancelled,
  onConfirmed,
}: BookingDialogsProps) => {
  const [dialog, setDialog] = useAtom(bookingDialogAtom)
  const close = () => setDialog(null)
  if (!dialog) return null
  if (dialog.kind === 'details') {
    const { booking } = dialog
    return (
      <Details
        booking={booking}
        onClose={close}
        onConfirmed={
          isAdmin
            ? () => {
                close()
                onRefresh()
                onConfirmed?.()
              }
            : undefined
        }
        onPayment={
          isAdmin
            ? (updated) => {
                setDialog({ kind: 'details', booking: updated })
                onRefresh()
              }
            : undefined
        }
        onCancel={() => {
          close()
          onRefresh()
          onCancelled?.()
        }}
        onMove={
          isAdmin
            ? () =>
                setDialog({
                  kind: 'move',
                  selection: { hallId: booking.hallId, start: booking.start, end: booking.end },
                  booking,
                })
            : undefined
        }
      />
    )
  }
  if (!calendar || !day) return null
  return (
    <BookingDrawer
      calendar={calendar}
      selection={dialog.selection}
      day={day}
      isAdmin={isAdmin}
      booking={dialog.kind === 'move' ? dialog.booking : undefined}
      onClose={close}
      onRefresh={onRefresh}
      onSuccess={(booking) => {
        close()
        onSaved?.(booking, dialog.kind === 'move')
        onRefresh()
      }}
    />
  )
}

import { Alert, Button, Drawer, Select, Skeleton } from '@mantine/core'
import { Controller } from 'react-hook-form'
import { PhoneInput } from '../phone-input'
import { DayPicker } from '../day-picker'
import { dayLabel, formatPhone } from '../../libs/format'
import { Login } from '../../pages/auth/ui/login'
import { useBookingForm } from './hooks/useBookingForm'
import { PriceBreakdown } from './ui/price-breakdown'
import { BookingOptions } from './ui/booking-options'
import type { BookingFormProps } from './types'

export function BookingDrawer(props: BookingFormProps) {
  const { calendar: initial, booking, isAdmin, onClose } = props
  const form = useBookingForm(props)
  const { session, day, slot, calendar, calendarError, price, error } = form
  return (
    <Drawer
      opened
      onClose={onClose}
      position="right"
      padding="xl"
      size="md"
      title={<span className="text-xl font-semibold">{booking ? 'Перенести бронь' : 'Бронирование'}</span>}
    >
      <div className="mb-5 text-sm text-slate-500">
        {initial.company.name} · {dayLabel(day)} · МСК
      </div>
      <div className="grid gap-4">
        {isAdmin && <DayPicker day={day} publicView onChange={form.changeDay} />}
        {calendarError && <Alert color="red">{calendarError.message}</Alert>}
        <Select
          label="Зал"
          data={initial.halls.map((item) => ({
            label:
              initial.locations.length > 1
                ? item.name + ' · ' + initial.locations.find((place) => place.id === item.locationId)?.name
                : item.name,
            value: item.id,
          }))}
          searchable
          nothingFoundMessage="Зал не найден"
          disabled={!calendar}
          value={slot.hallId}
          allowDeselect={false}
          onChange={(value) => value && form.changeHall(value)}
        />
        {!calendar ? (
          <Skeleton height={160} radius="lg" visible={!calendarError} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Начало"
                data={form.starts}
                value={String(slot.start)}
                allowDeselect={false}
                searchable
                nothingFoundMessage="Нет такого времени"
                placeholder="Нет времени"
                onChange={(value) => form.changeStart(Number(value))}
              />
              <Select
                label="Окончание"
                data={form.ends}
                value={String(slot.end)}
                allowDeselect={false}
                searchable
                nothingFoundMessage="Нет такого времени"
                onChange={(value) => form.changeEnd(Number(value))}
              />
            </div>
            {!booking && <BookingOptions form={form} isAdmin={isAdmin} />}
            {price ? (
              <PriceBreakdown price={price} duration={slot.end - slot.start} />
            ) : (
              <Alert color="orange">Выберите свободное время</Alert>
            )}
          </>
        )}
        {error && <Alert color="red">{error}</Alert>}
        {session ? (
          <form onSubmit={form.submit} className="grid gap-4">
            {form.needsPhone ? (
              <Controller
                name="clientPhone"
                control={form.control}
                render={({ field }) => (
                  <PhoneInput
                    label="Телефон клиента"
                    inputRef={field.ref}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={form.errors.clientPhone?.message}
                  />
                )}
              />
            ) : (
              <p className="text-sm text-slate-600">
                Клиент · {formatPhone(booking?.phone ?? session.phone)}
              </p>
            )}
            <Button
              size="md"
              type="submit"
              disabled={!price || form.discount.loading}
              loading={form.isSubmitting}
            >
              {booking
                ? 'Сохранить перенос'
                : form.occurrences > 1
                  ? 'Забронировать серию'
                  : 'Подтвердить бронь'}
            </Button>
          </form>
        ) : (
          <>
            <p className="mt-2 font-semibold">Войдите, чтобы забронировать</p>
            <Login />
          </>
        )}
      </div>
    </Drawer>
  )
}

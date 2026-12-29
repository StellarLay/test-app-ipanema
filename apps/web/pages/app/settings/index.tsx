import { Alert, Badge, Button, Checkbox, Modal, NumberInput, TextInput } from '@mantine/core'
import { IconMapPin, IconPencil, IconPlus, IconTicket } from '@tabler/icons-react'
import { Controller } from 'react-hook-form'
import { ScreenSkeleton } from '../../../components/skeletons'
import { useSettings } from './hooks/useSettings'
import type { SettingsProps } from './types'

export const RentalSettings = (props: SettingsProps) => {
  const { calendar } = props
  const {
    promos,
    error,
    message,
    editor,
    open,
    close,
    locationForm,
    promoForm,
    submitLocation,
    submitPromo,
  } = useSettings(props)
  const isLocation = editor?.kind === 'location'
  if (error) return <Alert color="red">{error.message}</Alert>
  if (!promos) return <ScreenSkeleton page="settings" />
  return (
    <section className="grid gap-5 lg:grid-cols-2">
      <article className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-extrabold">
            <IconMapPin size={22} /> Локации
          </h2>
          <Button size="sm" leftSection={<IconPlus size={16} />} onClick={() => open({ kind: 'location' })}>
            Добавить локацию
          </Button>
        </div>
        {calendar.locations.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 border-t border-slate-100 py-4"
          >
            <div>
              <b>{item.name}</b>
              <p className="text-sm text-slate-500">{item.address || 'Адрес не указан'}</p>
              <p className="text-xs text-slate-500">
                Залов: {calendar.halls.filter((hall) => hall.locationId === item.id).length}
              </p>
            </div>
            <Button
              variant="subtle"
              size="xs"
              leftSection={<IconPencil size={14} />}
              onClick={() => open({ kind: 'location', item })}
            >
              Изменить
            </Button>
          </div>
        ))}
      </article>
      <article className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-extrabold">
            <IconTicket size={22} /> Промокоды
          </h2>
          <Button size="sm" leftSection={<IconPlus size={16} />} onClick={() => open({ kind: 'promo' })}>
            Добавить промокод
          </Button>
        </div>
        {!promos.length && <p className="text-sm text-slate-500">Создайте первый промокод для клиентов.</p>}
        {promos.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 border-t border-slate-100 py-4"
          >
            <div>
              <b className="mr-2">
                {item.code} · −{item.percent}%
              </b>
              <Badge color={item.active ? 'teal' : 'gray'} variant="light">
                {item.active ? 'Активен' : 'Отключён'}
              </Badge>
            </div>
            <Button
              variant="subtle"
              size="xs"
              leftSection={<IconPencil size={14} />}
              onClick={() => open({ kind: 'promo', item })}
            >
              Изменить
            </Button>
          </div>
        ))}
      </article>
      {editor && (
        <Modal opened centered onClose={close} title={isLocation ? 'Локация' : 'Промокод'}>
          <form className="grid gap-4" onSubmit={isLocation ? submitLocation : submitPromo}>
            {isLocation ? (
              <>
                <TextInput
                  label="Название локации"
                  {...locationForm.register('name')}
                  error={locationForm.formState.errors.name && 'Введите название'}
                />
                <TextInput
                  label="Адрес"
                  {...locationForm.register('address')}
                  error={locationForm.formState.errors.address?.message}
                />
              </>
            ) : (
              <>
                <TextInput
                  label="Код"
                  placeholder="DANCE10"
                  {...promoForm.register('code')}
                  error={promoForm.formState.errors.code?.message}
                />
                <Controller
                  name="percent"
                  control={promoForm.control}
                  render={({ field }) => (
                    <NumberInput
                      label="Скидка, %"
                      min={1}
                      max={100}
                      allowDecimal={false}
                      {...field}
                      error={promoForm.formState.errors.percent && 'Укажите скидку от 1 до 100%'}
                    />
                  )}
                />
                <Checkbox label="Промокод активен" {...promoForm.register('active')} />
              </>
            )}
            {message && <Alert color="red">{message}</Alert>}
            <Button
              type="submit"
              loading={locationForm.formState.isSubmitting || promoForm.formState.isSubmitting}
            >
              Сохранить
            </Button>
          </form>
        </Modal>
      )}
    </section>
  )
}

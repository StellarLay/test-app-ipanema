import { Alert, Button, Checkbox, Drawer, NumberInput, Select, TextInput } from '@mantine/core'
import { Controller } from 'react-hook-form'
import { days, time, type HallInput } from '@ipanema/contracts'
import { durationLabel } from '../../../libs/format'
import { useHallEditor } from './hooks/useHallEditor'
import type { EditorProps } from './types'

const times = Array.from({ length: 49 }, (_, index) => ({
  value: String(index * 30),
  label: time(index * 30),
}))
const intervals = times.slice(1).map((item) => ({ ...item, label: durationLabel(Number(item.value)) }))

const TimeInput = ({
  label,
  value,
  onChange,
  duration = false,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  duration?: boolean
}) => {
  return (
    <Select
      label={label}
      data={duration ? intervals : times}
      value={String(value)}
      allowDeselect={false}
      searchable
      nothingFoundMessage="Нет такого времени"
      onChange={(value) => onChange(Number(value))}
    />
  )
}

export const Editor = (props: EditorProps) => {
  const { hall, onClose } = props
  const { control, register, submit, errors, isSubmitting, week, rates, addRate } = useHallEditor(props)
  return (
    <Drawer
      opened
      onClose={onClose}
      position="right"
      padding="xl"
      size="lg"
      title={<span className="text-xl font-semibold">{hall ? 'Редактировать зал' : 'Новый зал'}</span>}
    >
      <form className="grid gap-5" onSubmit={submit}>
        <TextInput
          label="Название зала"
          placeholder="Например, Большой зал"
          {...register('name')}
          error={errors.name && 'Введите название зала'}
        />
        <Controller
          control={control}
          name="locationId"
          render={({ field }) => (
            <Select
              label="Локация"
              data={props.locations.map((item) => ({ value: item.id, label: item.name }))}
              allowDeselect={false}
              {...field}
            />
          )}
        />
        <Controller
          control={control}
          name="price"
          render={({ field }) => (
            <NumberInput
              label="Базовая ставка, ₽/ч"
              min={1}
              max={1000000}
              allowDecimal={false}
              thousandSeparator=" "
              inputMode="numeric"
              {...field}
              error={errors.price && 'Введите ставку от 1 до 1 000 000 ₽'}
            />
          )}
        />
        <h3 className="font-semibold">Рабочие часы · МСК</h3>
        <Controller
          control={control}
          name="hours"
          render={({ field }) => (
            <div className="grid gap-2">
              {week.map((day) => {
                const hours = field.value.find((item) => item.day === day)
                const update = (value: HallInput['hours'][number]) =>
                  field.onChange([...field.value.filter((item) => item.day !== day), value])
                return (
                  <div key={day} className="grid grid-cols-[64px_1fr_1fr] items-center gap-2">
                    <Checkbox
                      label={days[day - 1]}
                      checked={!!hours}
                      onChange={(event) => {
                        if (event.target.checked) update({ day, start: 540, end: 1320 })
                        else field.onChange(field.value.filter((item) => item.day !== day))
                      }}
                    />
                    {hours ? (
                      <>
                        <TimeInput
                          label=""
                          value={hours.start}
                          onChange={(start) => update({ ...hours, start })}
                        />
                        <TimeInput label="" value={hours.end} onChange={(end) => update({ ...hours, end })} />
                      </>
                    ) : (
                      <span className="col-span-2 text-sm text-slate-400">Выходной</span>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        />
        <div>
          <h3 className="font-semibold">Тарифы</h3>
          <p className="mt-1 text-sm text-slate-500">
            Ставка действует для выбранных часов. Порог длительности учитывает всю бронь.
          </p>
        </div>
        {rates.fields.map((rate, index) => (
          <div key={rate.id} className="grid gap-3 rounded-xl bg-slate-50 p-4">
            <Controller
              name={`rates.${index}.days`}
              control={control}
              render={({ field }) => (
                <div className="flex flex-wrap gap-3">
                  {week.map((day) => (
                    <Checkbox
                      key={day}
                      label={days[day - 1]}
                      checked={field.value.includes(day)}
                      onChange={(event) =>
                        field.onChange(
                          event.target.checked
                            ? [...field.value, day]
                            : field.value.filter((value) => value !== day),
                        )
                      }
                    />
                  ))}
                </div>
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              {(['start', 'end', 'minDuration'] as const).map((fieldName, position) => (
                <Controller
                  key={fieldName}
                  name={`rates.${index}.${fieldName}`}
                  control={control}
                  render={({ field }) => (
                    <TimeInput
                      label={['С', 'До', 'Аренда от'][position]}
                      duration={fieldName === 'minDuration'}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              ))}
              <Controller
                name={`rates.${index}.price`}
                control={control}
                render={({ field }) => (
                  <NumberInput
                    label="Ставка, ₽/ч"
                    min={1}
                    max={1000000}
                    allowDecimal={false}
                    thousandSeparator=" "
                    inputMode="numeric"
                    {...field}
                  />
                )}
              />
            </div>
            <Button size="xs" color="red" variant="subtle" onClick={() => rates.remove(index)}>
              Удалить тариф
            </Button>
          </div>
        ))}
        <Button variant="light" onClick={addRate}>
          Добавить тариф
        </Button>
        {errors.root && <Alert color="red">{errors.root.message}</Alert>}
        {(errors.hours || errors.rates) && (
          <Alert color="red">Проверьте дни, интервалы и ставки тарифов</Alert>
        )}
        <Button type="submit" loading={isSubmitting}>
          Сохранить зал
        </Button>
      </form>
    </Drawer>
  )
}

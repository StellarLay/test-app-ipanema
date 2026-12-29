import { Alert, Button, TextInput } from '@mantine/core'
import { useSetup } from './hooks/useSetup'

export const Setup = () => {
  const { register, submit, errors, isSubmitting } = useSetup()
  return (
    <form className="mx-auto mt-10 grid max-w-md gap-5 rounded-2xl bg-white p-7 shadow-sm" onSubmit={submit}>
      <h1 className="text-2xl font-semibold">Создайте бизнес</h1>
      <TextInput
        label="Название компании"
        placeholder="Например, Студия ритма"
        {...register('name')}
        error={errors.name && 'Введите название до 100 символов'}
      />
      {errors.root && <Alert color="red">{errors.root.message}</Alert>}
      <Button loading={isSubmitting} type="submit">
        Перейти к настройке залов
      </Button>
    </form>
  )
}

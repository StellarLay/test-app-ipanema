import { Alert, Button, Input, PinInput } from '@mantine/core'
import { IconArrowRight } from '@tabler/icons-react'
import { Controller } from 'react-hook-form'
import { PhoneInput } from '../../../components/phone-input'
import { useLogin } from '../hooks/useLogin'

export const Login = () => {
  const { control, submit, errors, isSubmitting } = useLogin()
  return (
    <form className="grid gap-5" onSubmit={submit}>
      <Controller
        name="phone"
        control={control}
        render={({ field }) => (
          <PhoneInput
            label="Номер телефона"
            autoComplete="tel"
            inputRef={field.ref}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.phone?.message}
          />
        )}
      />
      <Controller
        name="code"
        control={control}
        render={({ field }) => (
          <Input.Wrapper label="Код подтверждения" error={errors.code && 'Введите код 0000'}>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <PinInput
                type="number"
                value={field.value}
                onChange={field.onChange}
                length={4}
                size="md"
                oneTimeCode
                getInputProps={(index) => ({ 'aria-label': 'Цифра кода ' + (index + 1) })}
              />
              <span className="text-xs font-medium text-slate-500">Тестовый код 0000</span>
            </div>
          </Input.Wrapper>
        )}
      />
      {errors.root && <Alert color="red">{errors.root.message}</Alert>}
      <Button size="md" type="submit" loading={isSubmitting} rightSection={<IconArrowRight size={18} />}>
        Войти
      </Button>
    </form>
  )
}

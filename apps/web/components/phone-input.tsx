import { InputBase } from '@mantine/core'
import { IMaskInput } from 'react-imask'
import { IconPhone } from '@tabler/icons-react'
import type { ComponentProps } from 'react'

const MaskedInput = ({
  ref,
  ...props
}: ComponentProps<'input'> & { onAccept: (value: string) => void; value: string }) => {
  return (
    <IMaskInput
      {...props}
      inputRef={ref}
      mask="+{7} (000) 000-00-00"
      lazy={false}
      unmask
      prepare={(text: string) => {
        const digits = text.replace(/\D/g, '')
        return digits.length === 11 && /^[78]/.test(digits) ? digits.slice(1) : text
      }}
    />
  )
}

type Props = {
  label: string
  value?: string
  onChange: (value: string) => void
  onBlur: () => void
  inputRef: (input: HTMLInputElement | null) => void
  error?: string
  autoComplete?: string
}

export const PhoneInput = ({ label, value, onChange, onBlur, inputRef, error, autoComplete }: Props) => {
  return (
    <InputBase
      component={MaskedInput}
      ref={inputRef}
      label={label}
      type="tel"
      autoComplete={autoComplete}
      inputMode="tel"
      leftSection={<IconPhone size={18} />}
      value={value ?? '7'}
      onAccept={onChange}
      onBlur={onBlur}
      error={error}
    />
  )
}

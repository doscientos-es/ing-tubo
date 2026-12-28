import { Field, FieldLabel, Input, PasswordInput } from '@doscientos/ui'
import { useId } from 'react'

type AuthFieldProps = { value: string; onChange: (value: string) => void }

export function EmailField({ value, onChange }: AuthFieldProps) {
  const id = useId()
  return (
    <Field>
      <FieldLabel htmlFor={id}>Correo electrónico</FieldLabel>
      <Input
        id={id}
        type="email"
        autoComplete="email"
        placeholder="nombre@empresa.com"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        required
      />
    </Field>
  )
}
export function PasswordField({
  label,
  autoComplete,
  minLength,
  value,
  onChange,
}: AuthFieldProps & {
  label: string
  autoComplete: 'current-password' | 'new-password'
  minLength?: number
}) {
  const id = useId()
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <PasswordInput
        id={id}
        autoComplete={autoComplete}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        {...(minLength ? { minLength } : {})}
        required
      />
    </Field>
  )
}

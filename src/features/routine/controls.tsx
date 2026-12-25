import type { ButtonHTMLAttributes, InputHTMLAttributes } from 'react'

const base =
  'inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-medium disabled:opacity-40'

export function Button({
  kind = 'ghost',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'ghost' | 'danger' | 'dangerSolid' }) {
  const k = {
    primary: 'bg-accent text-accent-fg',
    ghost: 'border border-line text-fg',
    danger: 'border border-danger text-danger',
    dangerSolid: 'bg-danger text-accent-fg',
  }[kind]
  return <button type="button" className={`${base} ${k} ${className}`} {...props} />
}

export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-fg placeholder:text-muted ${className}`}
      {...props}
    />
  )
}

/** Número que se guarda al salir del campo. */
export function NumberField({
  label,
  value,
  min = 0,
  onCommit,
}: {
  label: string
  value: number | undefined
  min?: number
  onCommit: (n: number) => void
}) {
  return (
    <label className="flex flex-1 flex-col gap-1 text-xs text-muted">
      {label}
      <input
        key={value}
        type="number"
        inputMode="numeric"
        min={min}
        defaultValue={value ?? ''}
        onBlur={(e) => {
          const n = Number(e.currentTarget.value)
          if (e.currentTarget.value !== '' && Number.isFinite(n) && n >= min && n !== value) onCommit(n)
        }}
        className="min-h-11 w-full rounded-xl border border-line bg-bg px-2 text-center text-base text-fg"
      />
    </label>
  )
}

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ComponentPropsWithRef } from 'react'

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

export function TextInput({ className = '', ...props }: ComponentPropsWithRef<'input'>) {
  return (
    <input
      className={`min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-fg placeholder:text-muted ${className}`}
      {...props}
    />
  )
}

/**
 * Entero entre `min` y `max` que se guarda al salir del campo. Si lo escrito no es válido
 * (vacío, decimal o fuera de rango) se restaura el valor guardado. El input no se recrea al
 * cambiar `value`, para no perder el foco.
 */
export function NumberField({
  label,
  value,
  min = 0,
  max,
  onCommit,
}: {
  label: string
  value: number | undefined
  min?: number
  max: number
  onCommit: (n: number) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const dirty = useRef(false)
  const [invalid, setInvalid] = useState(false)
  const shown = value === undefined ? '' : String(value)

  useEffect(() => {
    if (!dirty.current && ref.current) ref.current.value = shown
  }, [shown])

  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted">
      {label}
      <input
        ref={ref}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        defaultValue={shown}
        aria-invalid={invalid}
        onInput={() => {
          dirty.current = true
          setInvalid(false)
        }}
        onBlur={(e) => {
          if (!dirty.current) return
          dirty.current = false
          const input = e.currentTarget
          const n = Number(input.value)
          if (input.value !== '' && Number.isInteger(n) && n >= min && n <= max) {
            input.value = String(n)
            if (n !== value) onCommit(n)
          } else {
            input.value = shown
            setInvalid(true)
          }
        }}
        className="min-h-11 w-full rounded-xl border border-line bg-bg px-2 text-center text-base text-fg"
      />
      {invalid && (
        <span role="alert" className="text-danger">
          Solo {min}–{max}
        </span>
      )}
    </label>
  )
}

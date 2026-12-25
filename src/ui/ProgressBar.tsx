interface ProgressBarProps {
  /** Valor entre 0 y 100. */
  value: number
  className?: string
  label?: string
}

export function ProgressBar({ value, className = '', label }: ProgressBarProps) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      aria-label={label}
      className={`h-2 w-full overflow-hidden rounded-full bg-moderate ${className}`}
    >
      <div className="progress-fill h-full rounded-full bg-accent" style={{ width: `${v}%` }} />
    </div>
  )
}

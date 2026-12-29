import { TextInput } from '../routine/controls'
import type { AlignerDraft } from './dental'

export function AlignerFields({ value, onChange }: { value: AlignerDraft; onChange: (value: AlignerDraft) => void }) {
  const set = (patch: Partial<AlignerDraft>) => onChange({ ...value, ...patch })
  const number = (label: string, key: 'everyDays' | 'current' | 'total', max: number, placeholder?: string) => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted">
      {label}
      <TextInput
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        placeholder={placeholder}
        value={value[key]}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </label>
  )
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        Avisarme para cambiar de férula
        <input type="checkbox" className="size-6 shrink-0" checked={value.on} onChange={(e) => set({ on: e.target.checked })} />
      </label>
      {value.on && (
        <>
          <div className="flex gap-2">
            {number('Cada cuántos días', 'everyDays', 90)}
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted">
              Puesta el
              <TextInput type="date" value={value.since} onChange={(e) => set({ since: e.target.value })} />
            </label>
          </div>
          <div className="flex gap-2">
            {number('Férula número', 'current', 200, 'Opcional')}
            {number('De un total de', 'total', 200, 'Opcional')}
          </div>
          <p className="text-xs text-muted">Te avisamos a las 09:00 del día que toque.</p>
        </>
      )}
    </div>
  )
}

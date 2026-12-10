import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { Card } from '../../ui/Card'
import { WEEKDAYS, listDayTemplates, WEEKDAY_LETTERS, setSplitDay } from './routineData'

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

export function SplitEditor() {
  const templates = useLiveQuery(() => listDayTemplates(db), [])
  const split = useLiveQuery(() => db.weeklySplit.toArray(), [])
  if (!templates || !split) return null
  return (
    <Card className="flex flex-col gap-2">
      {WEEKDAYS.map((w) => {
        const value = split.find((s) => s.weekday === w)?.dayTemplateId ?? ''
        return (
          <label key={w} className="flex min-h-12 items-center gap-3">
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-sm font-medium"
            >
              {WEEKDAY_LETTERS[w - 1]}
            </span>
            <span className="sr-only">{DIAS[w - 1]}</span>
            <select
              aria-label={DIAS[w - 1]}
              value={value}
              onChange={(e) => void setSplitDay(db, w, e.target.value || null)}
              className="min-h-11 flex-1 rounded-xl border border-line bg-bg px-3"
            >
              <option value="">Descanso</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        )
      })}
    </Card>
  )
}

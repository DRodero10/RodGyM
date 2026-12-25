import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../data/db'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { Loading } from '../../ui/Loading'
import { WEEKDAYS, listDayTemplates, WEEKDAY_LETTERS, setSplitDay } from './routineData'

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

export function SplitEditor() {
  const templates = useLiveQuery(() => listDayTemplates(db), [])
  const split = useLiveQuery(() => db.weeklySplit.toArray(), [])
  if (!templates || !split) return <Loading />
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
              onChange={(e) => {
                const id = e.target.value || null
                void runSafe(() => setSplitDay(db, w, id), 'No se pudo guardar')
              }}
              className="min-h-11 w-full min-w-0 flex-1 truncate rounded-xl border border-line bg-bg px-3"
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

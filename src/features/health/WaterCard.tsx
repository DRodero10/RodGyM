import { useLiveQuery } from 'dexie-react-hooks'
import { useId, useRef, useState } from 'react'
import { db } from '../../data/db'
import { todayStr } from '../../lib/dates'
import { formatMl, waterSettings } from '../../lib/reminders'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { CardTitle } from '../../ui/CardTitle'
import { DropIcon } from '../../ui/icons'
import { dismissToast, toast } from '../../ui/toastStore'
import { Button } from '../routine/controls'
import { addWater, removeWater } from './healthRepo'
import { useNow } from './hooks'
import { WaterSettingsSheet } from './WaterSettingsSheet'

const UNDO_MS = 6000
const GLASS = 'M14 6h72l-8 108a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8z'

/** Vaso que se llena, con una ola suave. */
function Glass({ ratio }: { ratio: number }) {
  const clip = useId()
  const level = 122 - Math.min(1, ratio) * 112
  return (
    <svg viewBox="0 0 100 128" className="h-32 w-25 shrink-0 text-water" aria-hidden>
      <style>{'@keyframes water-wave{to{translate:-50px 0}}'}</style>
      <clipPath id={clip}>
        <path d={GLASS} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="100" height="128" fill="currentColor" opacity={0.07} />
        <g style={{ translate: `0 ${ratio > 0 ? level : 130}px`, transition: 'translate 0.7s var(--ease-app)' }}>
          <path
            d="M0 5q12.5-7 25 0t25 0 25 0 25 0 25 0 25 0V130H0z"
            fill="currentColor"
            opacity={0.85}
            style={{ animation: 'water-wave 2.4s linear infinite' }}
          />
        </g>
      </g>
      <path d={GLASS} fill="none" stroke="currentColor" strokeWidth={3} strokeLinejoin="round" />
    </svg>
  )
}

export function WaterCard() {
  const today = todayStr(useNow())
  const data = useLiveQuery(async () => {
    const [profile, logs] = await Promise.all([db.profile.get('me'), db.waterLogs.where('date').equals(today).toArray()])
    return { settings: waterSettings(profile), total: logs.reduce((sum, l) => sum + l.ml, 0) }
  }, [today])
  const [open, setOpen] = useState(false)
  const lastToast = useRef<number>(undefined)

  if (!data) return null
  const { settings, total } = data
  const done = total >= settings.goalMl

  const add = (ml: number) =>
    void runSafe(async () => {
      const log = await addWater(db, ml)
      if (lastToast.current !== undefined) dismissToast(lastToast.current)
      const id = toast(`Añadidos ${formatMl(ml)} ml de agua`, {
        action: { label: 'Deshacer', onClick: () => void runSafe(() => removeWater(db, log.id), 'No se pudo deshacer') },
      })
      lastToast.current = id
      setTimeout(() => dismissToast(id), UNDO_MS)
    }, 'No se pudo apuntar el agua')

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <CardTitle tone="water" Icon={DropIcon}>
          Agua
        </CardTitle>
        <button type="button" className="-my-2 min-h-11 rounded-xl px-2 text-sm text-muted underline" onClick={() => setOpen(true)}>
          Ajustes de agua
        </button>
      </div>
      <div className="flex items-center gap-4">
        <Glass ratio={total / settings.goalMl} />
        <div className="min-w-0 flex-1">
          <p role="status" className="num">
            <span className="text-3xl font-extrabold">{formatMl(total)}</span>
            <span className="text-sm text-muted"> / {formatMl(settings.goalMl)} ml</span>
          </p>
          {done ? (
            <p className="mt-2 inline-block animate-pop rounded-full bg-water px-3 py-1 text-sm font-semibold text-accent-fg">
              🎉 ¡Objetivo cumplido!
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">Te faltan {formatMl(settings.goalMl - total)} ml</p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button kind="primary" className="bg-water! px-2!" onClick={() => add(settings.glassMl)}>
          + Vaso {formatMl(settings.glassMl)} ml
        </Button>
        <Button className="px-2!" onClick={() => add(settings.bottleMl)}>
          + Botella {formatMl(settings.bottleMl)} ml
        </Button>
      </div>
      {open && <WaterSettingsSheet settings={settings} onClose={() => setOpen(false)} />}
    </Card>
  )
}

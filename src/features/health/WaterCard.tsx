import { useLiveQuery } from 'dexie-react-hooks'
import { useId, useRef, useState } from 'react'
import { db } from '../../data/db'
import { todayStr } from '../../lib/dates'
import { formatMl, waterSettings } from '../../lib/reminders'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { DropIcon } from '../../ui/icons'
import { dismissToast, toast } from '../../ui/toastStore'
import { CompactTitle } from '../home/CompactTitle'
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
    <svg viewBox="0 0 100 128" className="h-14 w-11 shrink-0 text-water" aria-hidden>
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
      <path d={GLASS} fill="none" stroke="currentColor" strokeWidth={5} strokeLinejoin="round" />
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

  const quickButton = 'min-w-0 flex-wrap content-center gap-x-0.5 px-0! font-bold! leading-none'
  const quick = (ml: number) => (
    <>
      <span className="num">+{formatMl(ml)}</span>
      <span className="text-[10px] font-medium">ml</span>
    </>
  )

  return (
    <Card className="flex min-w-0 flex-col p-3">
      <div className="flex items-center justify-between gap-1">
        <CompactTitle tone="water" Icon={DropIcon}>
          Agua
        </CompactTitle>
        <button
          type="button"
          aria-label="Ajustes de agua"
          className="-my-2.5 -mr-2.5 flex size-11 shrink-0 items-center justify-center rounded-xl text-muted"
          onClick={() => setOpen(true)}
        >
          <GearIcon />
        </button>
      </div>
      <div className="mt-2 flex items-center gap-1.5">
        <Glass ratio={total / settings.goalMl} />
        <p role="status" className="num min-w-0 whitespace-nowrap leading-tight">
          <span className="block text-2xl font-extrabold">{formatMl(total)}</span>
          <span className="block text-xs text-muted">/ {formatMl(settings.goalMl)} ml</span>
        </p>
      </div>
      {done ? (
        <p className="mt-2 animate-pop self-start rounded-lg bg-water px-2 py-0.5 text-xs font-semibold text-accent-fg">
          🎉 ¡Cumplido!
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted">Te faltan {formatMl(settings.goalMl - total)} ml</p>
      )}
      <div className="mt-auto grid grid-cols-2 gap-1.5 pt-3">
        <Button
          kind="primary"
          className={`${quickButton} bg-water!`}
          aria-label={`+${formatMl(settings.glassMl)} ml (vaso)`}
          onClick={() => add(settings.glassMl)}
        >
          {quick(settings.glassMl)}
        </Button>
        <Button
          className={quickButton}
          aria-label={`+${formatMl(settings.bottleMl)} ml (botella)`}
          onClick={() => add(settings.bottleMl)}
        >
          {quick(settings.bottleMl)}
        </Button>
      </div>
      {open && <WaterSettingsSheet settings={settings} onClose={() => setOpen(false)} />}
    </Card>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-[18px]" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.700-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.5a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z" />
    </svg>
  )
}

import { useState } from 'react'
import { db } from '../../data/db'
import { isTime, WATER_INTERVALS, type WaterSettings } from '../../lib/reminders'
import { runSafe } from '../../lib/runSafe'
import { requestPermission } from '../../notifications'
import { NumberField } from '../routine/controls'
import { saveWaterSettings, type WaterPatch } from './healthRepo'
import { DENIED_HELP, ReminderNotes } from './ReminderNotes'
import { syncReminders } from './reminderSync'
import { Sheet } from './Sheet'

const field = 'min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-base text-fg'

export function WaterSettingsSheet({ settings, onClose }: { settings: WaterSettings; onClose: () => void }) {
  const [denied, setDenied] = useState(false)
  const save = (patch: WaterPatch) => void runSafe(() => saveWaterSettings(db, patch), 'No se pudo guardar')

  const toggle = (on: boolean) =>
    void runSafe(async () => {
      const blocked = on && (await requestPermission()) !== 'granted'
      setDenied(blocked)
      if (blocked) return
      await saveWaterSettings(db, { waterReminders: on })
      // Por si los ajustes ya estaban así y lo único que cambió es el permiso.
      await syncReminders()
    }, 'No se pudieron activar los avisos')

  const time = (label: string, value: string, key: 'waterFrom' | 'waterTo') => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted">
      {label}
      <input type="time" className={field} value={value} onChange={(e) => isTime(e.target.value) && save({ [key]: e.target.value })} />
    </label>
  )

  return (
    <Sheet title="Ajustes de agua" onClose={onClose}>
      <div className="flex items-start gap-2">
        <NumberField label="Objetivo diario (ml)" value={settings.goalMl} min={250} max={10000} onCommit={(n) => save({ waterGoalMl: n })} />
        <NumberField label="Vaso (ml)" value={settings.glassMl} min={50} max={2000} onCommit={(n) => save({ waterGlassMl: n })} />
        <NumberField label="Botella (ml)" value={settings.bottleMl} min={100} max={3000} onCommit={(n) => save({ waterBottleMl: n })} />
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span className="font-medium">Recordarme beber</span>
        <input type="checkbox" className="size-6" checked={settings.reminders} onChange={(e) => toggle(e.target.checked)} />
      </label>
      {denied && (
        <p role="alert" className="text-sm text-danger">
          {DENIED_HELP}
        </p>
      )}
      {settings.reminders && (
        <>
          <label className="flex flex-col gap-1 text-xs text-muted">
            Avisar cada
            <select className={field} value={settings.intervalMin} onChange={(e) => save({ waterIntervalMin: Number(e.target.value) })}>
              {WATER_INTERVALS.map((n) => (
                <option key={n} value={n}>
                  {n} minutos
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            {time('Desde', settings.from, 'waterFrom')}
            {time('Hasta', settings.to, 'waterTo')}
          </div>
          <p className="text-xs text-muted">Al apuntar agua, el siguiente aviso se retrasa. Con el objetivo cumplido no avisa más ese día.</p>
        </>
      )}
      <ReminderNotes water />
    </Sheet>
  )
}

import { useState } from 'react'
import { exportJson, importData, parseBackup, type BackupFile } from '../../data/backup'
import { ensureCatalog } from '../../data/catalog'
import { db } from '../../data/db'
import { formatLong, todayStr } from '../../lib/dates'
import { runSafe } from '../../lib/runSafe'
import { Card } from '../../ui/Card'
import { toast } from '../../ui/toastStore'
import { useAction } from '../../ui/useAction'
import { Button } from './controls'
import { downloadFile } from './download'

/** Descarga la copia de seguridad completa (rutina, bloques e historial). */
export async function downloadBackup(): Promise<void> {
  const today = todayStr()
  const profile = await db.profile.get('me')
  await db.profile.put({ ...(profile ?? { id: 'me', units: 'kg' as const }), lastBackupAt: today })
  const saved = await downloadFile(`rodsalud-copia-${today}.json`, await exportJson(db))
  // Si se cierra el menú de compartir no hay copia: se conserva la fecha anterior.
  if (!saved) await db.profile.update('me', { lastBackupAt: profile?.lastBackupAt })
}

/** Zona "Copia de seguridad": guardar o restaurar todos los datos. */
export function BackupZone({ onRestored }: { onRestored?: () => void }) {
  const [pending, setPending] = useState<BackupFile | null>(null)
  const { busy, run } = useAction()

  return (
    <Card className="flex flex-col gap-3" aria-label="Copia de seguridad" role="group">
      <h2 className="font-medium">Copia de seguridad</h2>
      <p className="text-sm text-muted">Incluye rutina, bloques e historial.</p>
      <Button
        disabled={busy}
        onClick={() =>
          run(async () => {
            await downloadBackup()
            // Evita que un doble toque descargue dos archivos.
            await new Promise((r) => setTimeout(r, 800))
          }, 'No se pudo guardar la copia')
        }
      >
        Guardar copia completa
      </Button>
      <label className="flex flex-col gap-2 text-sm">
        <span className="font-medium">Restaurar copia</span>
        <input
          type="file"
          accept=".json,application/json"
          aria-label="Restaurar copia"
          className="min-w-0 text-sm"
          disabled={busy}
          onChange={async (e) => {
            const input = e.target
            const f = input.files?.[0]
            if (!f) return
            setPending(null)
            await runSafe(async () => setPending(parseBackup(await f.text())), 'No se pudo leer la copia')
            input.value = ''
          }}
        />
      </label>
      {pending && (
        <div className="flex flex-col gap-2" role="alertdialog" aria-label="Confirmar restauración">
          <p className="text-sm text-danger">
            {pending.exportedAt ? `Copia del ${formatLong(todayStr(new Date(pending.exportedAt))).toLowerCase()}. ` : ''}
            Reemplaza TODO: rutina, bloques e historial actuales se pierden.
          </p>
          <div className="flex gap-2">
            <Button className="flex-1" disabled={busy} onClick={() => setPending(null)}>
              Cancelar
            </Button>
            <Button
              kind="dangerSolid"
              className="flex-1"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await importData(pending, db)
                  await ensureCatalog(db)
                  setPending(null)
                  toast('Copia restaurada')
                  onRestored?.()
                }, 'No se pudo restaurar')
              }
            >
              Sí, restaurar
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}

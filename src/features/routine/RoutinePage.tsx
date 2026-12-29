import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { ensureCatalog } from '../../data/catalog'
import { db } from '../../data/db'
import { BackupZone } from './Backup'
import { BlockEditor } from './BlockEditor'
import { ClearRoutine } from './ClearRoutine'
import { DayEditor } from './DayEditor'
import { DayList } from './DayList'
import { exportRoutineJson } from '../../data/routineFile'
import { runSafe } from '../../lib/runSafe'
import { Loading } from '../../ui/Loading'
import { useAction } from '../../ui/useAction'
import { Button } from './controls'
import { downloadFile } from './download'
import { FirstUse } from './FirstUse'
import { ImportRoutine } from './ImportRoutine'
import { PlanModeCard } from './PlanModeCard'
import { SettingsCard } from './SettingsCard'
import { SplitEditor } from './SplitEditor'
import { VersionInfo } from './VersionInfo'

type Tab = 'dias' | 'split' | 'bloque'
const TABS: [Tab, string][] = [
  ['dias', 'Días'],
  ['split', 'Semana'],
  ['bloque', 'Bloque'],
]

async function downloadRoutine() {
  await downloadFile('rodsalud-rutina.json', await exportRoutineJson(db))
  // Evita que un doble toque descargue dos archivos.
  await new Promise((r) => setTimeout(r, 800))
}

export function RoutinePage() {
  const [tab, setTab] = useState<Tab>('dias')
  const [editing, setEditing] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const exporting = useAction()
  const count = useLiveQuery(() => db.dayTemplates.count(), [])

  useEffect(() => {
    void runSafe(() => ensureCatalog(db), 'No se pudo cargar el catálogo')
  }, [])

  const closeEditor = useCallback(() => setEditing(null), [])

  // Tocar "Rutina" en la barra inferior estando dentro vuelve a la lista.
  const { key } = useLocation()
  const [lastKey, setLastKey] = useState(key)
  if (key !== lastKey) {
    setLastKey(key)
    setEditing(null)
    setImporting(false)
    setClearing(false)
  }

  if (count === undefined) return <Loading />
  if (importing)
    return (
      <ImportRoutine
        hasRoutine={count > 0}
        onBack={() => setImporting(false)}
        onDone={(msg, needsSplit) => {
          setNotice(msg)
          setImporting(false)
          setTab(needsSplit ? 'split' : 'dias')
        }}
      />
    )
  if (count === 0 && !editing) return <FirstUse onCreated={setEditing} onImport={() => setImporting(true)} />
  if (editing) return <DayEditor id={editing} onBack={closeEditor} />

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Rutina</h1>
      {notice && (
        <p role="status" className="rounded-xl border border-accent p-3 text-sm">
          {notice}
        </p>
      )}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => { setNotice(null); setClearing(false); setImporting(true) }}>
          Importar rutina
        </Button>
        <Button
          className="flex-1"
          disabled={exporting.busy}
          onClick={() => void exporting.run(downloadRoutine, 'No se pudo exportar')}
        >
          Exportar mi rutina
        </Button>
      </div>
      {clearing ? (
        <ClearRoutine
          onCancel={() => setClearing(false)}
          onCleared={() => {
            setClearing(false)
            setNotice(null)
            setTab('dias')
            window.scrollTo(0, 0)
          }}
        />
      ) : (
        <Button kind="dangerSolid" onClick={() => setClearing(true)}>
          Borrar rutina actual
        </Button>
      )}
      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl border border-line p-1">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`min-h-11 rounded-lg text-sm font-medium ${
              tab === k ? 'bg-accent text-accent-fg' : 'text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'dias' && <DayList onOpen={setEditing} />}
      {tab === 'split' && (
        <>
          <PlanModeCard />
          <SplitEditor />
        </>
      )}
      {tab === 'bloque' && <BlockEditor />}
      <SettingsCard />
      <BackupZone
        onRestored={() => {
          setNotice(null)
          setClearing(false)
          setTab('dias')
          window.scrollTo(0, 0)
        }}
      />
      <VersionInfo />
    </div>
  )
}

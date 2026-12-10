import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { ensureCatalog } from '../../data/catalog'
import { db } from '../../data/db'
import { BlockEditor } from './BlockEditor'
import { DayEditor } from './DayEditor'
import { DayList } from './DayList'
import { FirstUse } from './FirstUse'
import { SplitEditor } from './SplitEditor'

type Tab = 'dias' | 'split' | 'bloque'
const TABS: [Tab, string][] = [
  ['dias', 'Días'],
  ['split', 'Semana'],
  ['bloque', 'Bloque'],
]

export function RoutinePage() {
  const [tab, setTab] = useState<Tab>('dias')
  const [editing, setEditing] = useState<string | null>(null)
  const count = useLiveQuery(() => db.dayTemplates.count(), [])

  useEffect(() => {
    void ensureCatalog(db)
  }, [])

  if (count === undefined) return null
  if (count === 0 && !editing) return <FirstUse onCreated={setEditing} />
  if (editing) return <DayEditor id={editing} onBack={() => setEditing(null)} />

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Rutina</h1>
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
      {tab === 'split' && <SplitEditor />}
      {tab === 'bloque' && <BlockEditor />}
    </div>
  )
}

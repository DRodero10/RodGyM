import { db } from '../../data/db'
import { loadExampleRoutine } from '../../data/seed'
import { Card } from '../../ui/Card'
import { useAction } from '../../ui/useAction'
import { BackupZone } from './Backup'
import { Button } from './controls'
import { createDayTemplate } from './routineData'
import { VersionInfo } from './VersionInfo'

export function FirstUse({ onCreated, onImport }: { onCreated: (id: string) => void; onImport: () => void }) {
  const { busy, run } = useAction()
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Tu rutina</h1>
        <p className="mt-1 text-sm text-muted">Aún no tienes ninguna. Elige cómo empezar.</p>
      </div>
      <Card className="flex flex-col gap-3">
        <h2 className="font-medium">Crear mi rutina a mano</h2>
        <p className="text-sm text-muted">Define tus tipos de día, ejercicios y split semanal.</p>
        <Button
          kind="primary"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const t = await createDayTemplate(db, 'Mi primer día')
              onCreated(t.id)
            }, 'No se pudo crear')
          }
        >
          Crear mi rutina a mano
        </Button>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-medium">Generar con el planificador</h2>
        <p className="text-sm text-muted">Un cuestionario corto crea la rutina por ti.</p>
        <Button disabled>Próximamente</Button>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-medium">Importar rutina desde archivo</h2>
        <p className="text-sm text-muted">Un archivo .json con tu rutina, por ejemplo generado por una IA a partir de tus notas.</p>
        <Button disabled={busy} onClick={onImport}>
          Importar rutina desde archivo
        </Button>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-medium">Cargar rutina de ejemplo</h2>
        <p className="text-sm text-muted">
          Pecho, espalda, pierna y ABS en 7 días, con un bloque de 4 semanas. Puedes editarla después.
        </p>
        <Button
          disabled={busy}
          onClick={() => run(() => loadExampleRoutine(db), 'No se pudo cargar el ejemplo')}
        >
          Cargar rutina de ejemplo
        </Button>
      </Card>
      <BackupZone />
      <VersionInfo />
    </div>
  )
}

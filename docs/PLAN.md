# RodSalud (antes RodGyM) — Plan del proyecto

## 1. Objetivo

Una app web pensada para usarla desde el móvil en el gimnasio, que responda a tres preguntas:

1. **¿He ido?** Qué días he entrenado este mes frente a lo que tenía planificado.
2. **¿Qué toca hoy?** La rutina del día: grupo muscular, ejercicios, series, repeticiones e intensidad.
3. **¿Cuánto he levantado?** Peso × repeticiones de cada serie, con historial y progreso por ejercicio.

Cualquiera puede usarla: la página se sirve desde **GitHub Pages** y **los datos de cada persona se guardan solo en su dispositivo**. No hay servidor, cuentas ni base de datos compartida.

## 2. Lo que ya tengo diseñado (capturas de referencia)

![Diseño de referencia](diseno-referencia.png)

### Resumen del mes
- "DICIEMBRE 2026 · 5 de 31 días entrenados" + barra de progreso.
- "52 % cumplido a hoy": días entrenados frente a días planificados hasta hoy.

### Calendario mensual
- Semana de lunes a domingo; en cada día, el número y lo que toca (Pecho + run, Espalda, Pierna, ABS + run).
- **Color = intensidad del día**: Pesado (verde lima), Moderado (verde oscuro), Suave (solo borde).
- **Marca = estado**: ✓ hecho, ✕ no entrené, ◐ a medias, sin marca = pendiente o futuro.
- El día de hoy va resaltado con borde.

### Vista del día
- Navegación ‹ › entre días: "Miércoles 9 de diciembre · hoy".
- Contexto del bloque: "Semana 2 · Sube un poco".
- Etiqueta de intensidad + título ("Pierna + ABS") + "10 ejercicios · a 1–2 repeticiones del fallo".
- Ejercicios agrupados por músculo (Cuádriceps, Femoral, Glúteo…), cada uno con:
  - nombre + variante (Sentadilla · Hack squat; Peso muerto rumano · Mancuerna),
  - objetivo `series × peso · reps` ("4 × peso por definir · 6"),
  - barra de progreso de series completadas.

### Split de ejemplo (el mío)
| L | M | X | J | V | S | D |
|---|---|---|---|---|---|---|
| Pecho + run | Espalda | Pierna | Pecho + run | ABS + run | Espalda | Pierna |

## 3. Dos formas de crear la rutina

Al abrir la app por primera vez, la persona elige:

### A. Rutina manual
- Crea sus tipos de día (Pecho + run, Espalda, Pierna + ABS…) con los ejercicios que quiera, del catálogo o propios.
- Por ejercicio: series, rango de reps, RIR objetivo y descanso.
- Asigna cada tipo de día a los días de la semana.
- Elige la intensidad de cada día o un patrón por bloque.

### B. Planificador automático (asistente)
Un cuestionario corto que genera la rutina. Después se puede editar igual que una manual.

**Preguntas**
1. **Objetivo**: ganar fuerza · ganar músculo · perder grasa · mantenerse / salud general.
2. **Días disponibles**: qué días de la semana puede entrenar (p. ej. L, X, V) y cuánto tiempo por sesión (45, 60 o 90 min).
3. **Nivel**: principiante (< 6 meses) · intermedio · avanzado.
4. **Material**: gimnasio completo · mancuernas y banco · en casa con peso corporal.
5. **Cardio**: no · algunos días · todos los días, y de qué tipo (correr, bici, elíptica).
6. **Limitaciones** (opcional): zonas que evitar (rodilla, hombro, lumbar) → se excluyen los ejercicios marcados para esa zona.
7. **Prioridad muscular** (opcional): un grupo al que dar más volumen.

**Cómo se genera (reglas, sin IA)**
- **Elección del split según los días**:
  - 2–3 días → cuerpo completo.
  - 4 días → torso / pierna ×2.
  - 5 días → torso / pierna + empuje / tirón / pierna.
  - 6 días → empuje / tirón / pierna ×2.
- **Parámetros según el objetivo**:

  | Objetivo | Reps | Series por ejercicio | RIR | Descanso | Cardio |
  |---|---|---|---|---|---|
  | Fuerza | 3–6 en básicos, 6–10 en accesorios | 3–5 | 1–3 | 2–4 min | opcional |
  | Músculo | 6–12 | 3–4 | 1–2 | 1,5–2 min | opcional |
  | Perder grasa | 8–15 | 3 | 1–3 | 1–1,5 min | 3–5 sesiones/semana, se añade "+ run" |
  | Salud general | 8–12 | 2–3 | 2–3 | 1–2 min | 2–3 sesiones/semana |

- **Volumen según el nivel**: principiante ~10 series por músculo y semana, intermedio ~14, avanzado ~18. Ajustado al tiempo por sesión.
- **Ejercicios**: plantillas por patrón de movimiento (empuje horizontal o vertical, tirón, sentadilla, bisagra de cadera, core…). Para cada patrón se elige el ejercicio según el material y las limitaciones.
- **Periodización**: bloques de 4 semanas (1 · Base, 2 · Sube un poco, 3 · Aprieta, 4 · Descarga). La intensidad Pesado / Moderado / Suave de cada día sale del bloque y de la posición en la semana.
- El resultado se muestra como **vista previa**. Se puede regenerar o aceptar, y después se edita a mano.

## 4. Funcionalidades

### MVP (v1)
1. **Primer uso**: elegir rutina manual o planificador.
2. **Editor de rutina**: tipos de día, ejercicios, split semanal e intensidades.
3. **Calendario y resumen mensual** como en las capturas.
4. **Registro del entreno**
   - Vista del día: apuntar peso y reps de cada serie con dos toques.
   - Sugerir el peso de la última vez ("peso por definir" solo la primera vez).
   - Estado del día: hecho, a medias o no entrenado (automático según las series registradas, editable).
   - Cardio: duración y distancia opcionales.
5. **Progreso por ejercicio**: historial, mejor marca, 1RM estimado y gráfica.
6. **Copia de seguridad**: exportar e importar todos los datos en un archivo JSON. Es imprescindible porque los datos solo viven en el dispositivo.

### Después (v2+)
- Progresión automática: si completas todas las reps al RIR objetivo, sube +2,5 kg (o +1 rep).
- Temporizador de descanso.
- Rachas y volumen semanal por grupo muscular.
- Reajuste automático del plan al acabar cada bloque de 4 semanas.
- Sincronización opcional entre dispositivos (ver §6).

## 5. Modelo de datos (borrador)

```
profile            goal, level, equipment, available_days, session_minutes, limitations, units (kg)
exercise           id, name, variant, muscle_group, pattern, equipment, avoid_for[], is_custom
day_template       id, name ("Pierna + ABS"), has_cardio
template_exercise  id, day_template_id, exercise_id, order, sets, reps_min, reps_max, rir_target, rest_s
weekly_split       weekday (1–7) → day_template_id (o descanso)
training_block     id, start_date, weeks[{label: "Sube un poco", intensity_pattern}]
planned_day        date, day_template_id, intensity (heavy|moderate|light), note, postponed   ← solo excepciones
workout_session    id, date, day_template_id, status (done|partial|skipped), notes
set_log            id, session_id, exercise_id, set_number, weight_kg, reps, rir
cardio_log         id, session_id, minutes, km
```

**Qué toca cada día** (`src/lib/plan.ts`): excepción de `planned_day` > modo > descanso. `profile.planMode` elige el modo:
- `weekly` (por defecto): `weekly_split` por día de la semana. "Aplazar" escribe excepciones marcadas con `postponed`, sin salir de la semana.
- `sequence`: el split solo dice qué días hay gimnasio; toca el tipo de día siguiente (por `order`) al de la última sesión hecha o a medias. Los días pasados sin sesión no avanzan; el futuro es una proyección. Ignora las excepciones `postponed`.

`workout_session.day_template_id` es el entreno hecho de verdad: si se cambia el día, pasa al nuevo al apuntar una serie de él.

Cálculos derivados (no se guardan):
- **% cumplido a hoy** = días con sesión hecha / días planificados hasta hoy.
- **1RM estimado** (Epley) = peso × (1 + reps / 30).
- **Récord** = mejor 1RM estimado o mayor peso por ejercicio.

## 6. Arquitectura: GitHub Pages + datos en el dispositivo

```
GitHub (repo RodGyM)
  └─ push a main ─▶ GitHub Actions ─▶ build ─▶ GitHub Pages (https://<usuario>.github.io/RodGyM/)
                                                   │  solo archivos estáticos (HTML/JS/CSS)
                                                   ▼
                              Navegador de cada persona
                              └─ IndexedDB (Dexie): perfil, rutina, entrenos  ← privado, no sale del dispositivo
```

- **Sin backend ni cuentas.** GitHub solo sirve la página; nunca recibe datos de nadie.
- **Privacidad**: cada navegador tiene su propia base de datos. Dos personas con la misma URL no ven nada la una de la otra.
- **PWA instalable y offline**: un service worker guarda la app en caché, así que funciona en el gimnasio sin cobertura.
- **Almacenamiento persistente**: se pide `navigator.storage.persist()` para que el navegador no borre los datos si falta espacio.
- **Riesgos y cómo cubrirlos**:
  - Borrar los datos del navegador o cambiar de móvil = se pierde todo → exportar/importar JSON y un aviso periódico ("hace 30 días que no haces copia").
  - En iPhone, Safari puede borrar los datos de webs no usadas en semanas → recomendar instalarla en la pantalla de inicio (las PWA instaladas no tienen ese límite).
- **Sincronización futura (opcional)**: que cada persona use su propio almacenamiento (archivo en su Google Drive, o un Gist privado suyo). La app seguiría sin servidor propio.

## 7. Stack

| Pieza | Elección | Por qué |
|---|---|---|
| Frontend | **React + TypeScript + Vite** | Genera una web estática, ideal para GitHub Pages. |
| Rutas | React Router con `HashRouter` | GitHub Pages no sabe redirigir rutas de una SPA; con `#/` funcionan los enlaces directos. |
| Estilos | **Tailwind CSS** | Facilita replicar el tema oscuro con verde lima. |
| Datos | **Dexie (IndexedDB)** | Base de datos local, rápida y con consultas reactivas. |
| PWA | vite-plugin-pwa | Instalable y offline. |
| Gráficas | Recharts | Evolución por ejercicio. |
| Despliegue | **GitHub Actions → GitHub Pages** | Publicación automática en cada push a `main`. |
| Tests | Vitest + Playwright | Generador de rutinas y cálculos (unitarios) y flujos principales (e2e). |

## 8. Estructura del repositorio (prevista)

```
RodGyM/
├── .github/workflows/deploy.yml   build + publicación en Pages
├── docs/                          plan, decisiones, capturas
├── public/                        iconos PWA, manifest
├── src/
│   ├── app/            rutas, layout, primer uso
│   ├── data/           esquema Dexie, export/import, catálogo de ejercicios (JSON)
│   ├── planner/        asistente + generador de rutinas (funciones puras, muy testeadas)
│   ├── features/
│   │   ├── calendar/   vista mensual + resumen
│   │   ├── day/        vista del día + registro de series
│   │   ├── routine/    editor manual
│   │   └── progress/   historial y gráficas
│   ├── lib/            cálculos (1RM, % cumplido, fechas)
│   └── ui/             componentes comunes
└── tests/
```

## 9. Fases

1. **Fase 0 — Base**: Vite + TS + Tailwind, tema oscuro, PWA, Dexie, despliegue en GitHub Pages con Actions.
2. **Fase 1 — Rutina manual**: catálogo de ejercicios, editor de tipos de día y split.
3. **Fase 2 — Calendario**: vista mensual, intensidades, estados y resumen.
4. **Fase 3 — Registro**: vista del día, series, sugerencia del último peso, cardio.
5. **Fase 4 — Planificador**: asistente + generador por reglas + vista previa.
6. **Fase 5 — Progreso y copias**: historial, récords, gráficas, exportar/importar.
7. **Fase 6 — Extras**: progresión automática, temporizador, reajuste por bloque.

Las fases 1 y 4 comparten el mismo modelo de rutina: el planificador solo rellena lo que el editor manual permite tocar.

## 10. Decisiones pendientes

- ¿Un día "a medias" cuenta para el % cumplido?
- Unidades: ¿solo kg o también lb?
- Tamaño del catálogo inicial de ejercicios (propuesta: ~80, con nombre en español y variante).
- ¿Repo público (necesario para GitHub Pages gratis en cuentas personales) o privado con GitHub Pro?

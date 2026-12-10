# RodGyM — Plan del proyecto

## 1. Objetivo

Una app web personal, pensada para usarla desde el móvil en el gimnasio, que responda a tres preguntas:

1. **¿He ido?** Qué días he entrenado este mes frente a lo que tenía planificado.
2. **¿Qué toca hoy?** La rutina del día: grupo muscular, ejercicios, series, repeticiones e intensidad.
3. **¿Cuánto he levantado?** Peso × repeticiones de cada serie, con historial y progreso por ejercicio.

Un único usuario (yo), pero con los datos sincronizados entre móvil y ordenador.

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

### Split semanal que se deduce del calendario
| L | M | X | J | V | S | D |
|---|---|---|---|---|---|---|
| Pecho + run | Espalda | Pierna | Pecho + run | ABS + run | Espalda | Pierna |

## 3. Funcionalidades

### MVP (v1)
1. **Rutina (plantilla)**
   - Crear tipos de día (Pecho + run, Espalda, Pierna + ABS…) con su lista de ejercicios ordenada y agrupada por músculo.
   - Por ejercicio: series, rango de reps objetivo y RIR objetivo (repeticiones en reserva).
   - Asignar tipos de día a los días de la semana (el split de arriba).
2. **Planificación**
   - Generar el calendario del mes a partir del split.
   - Intensidad por día (Pesado / Moderado / Suave), editable a mano.
   - Bloques de semanas con nota ("Semana 2 · Sube un poco").
3. **Registro del entreno**
   - Desde la vista del día: apuntar peso y reps de cada serie con dos toques.
   - Sugerir el peso a partir de la última vez ("peso por definir" solo la primera vez).
   - Marcar el día como hecho, a medias o no entrenado (también automático: si hay series registradas, cuenta como hecho o a medias).
   - Cardio ("run"): duración y distancia opcionales.
4. **Calendario y resumen mensual** como en las capturas.
5. **Progreso por ejercicio**
   - Historial de sesiones, mejor marca (peso máximo, mejor serie) y 1RM estimado.
   - Gráfica de evolución.

### Después (v2+)
- Sugerencia de progresión: si completas todas las reps al RIR objetivo, sube +2,5 kg (o +1 rep).
- Temporizador de descanso entre series.
- Racha de semanas cumplidas, estadísticas de volumen semanal por grupo muscular.
- Exportar/importar datos (CSV/JSON).
- Modo offline completo con sincronización en segundo plano.

## 4. Modelo de datos (borrador)

```
exercise           id, name, variant, muscle_group, equipment, notes
day_template       id, name ("Pierna + ABS"), has_cardio, color?
template_exercise  id, day_template_id, exercise_id, order, sets, reps_min, reps_max, rir_target
weekly_split       weekday (1–7) → day_template_id (o descanso)
training_block     id, name, start_date, weeks, notes por semana ("Sube un poco")
planned_day        date, day_template_id, intensity (heavy|moderate|light), note
workout_session    id, date, day_template_id, status (done|partial|skipped), started_at, notes
set_log            id, session_id, exercise_id, set_number, weight_kg, reps, rir
cardio_log         id, session_id, minutes, km
```

Cálculos derivados (no se guardan):
- **% cumplido a hoy** = días con sesión `done` (o `partial`, a decidir) / días planificados hasta hoy.
- **1RM estimado** (Epley) = peso × (1 + reps / 30).
- **Récord** = mejor 1RM estimado o mayor peso por ejercicio.

## 5. Stack propuesto

| Pieza | Elección | Por qué |
|---|---|---|
| Frontend | **React + TypeScript + Vite** | Rápido, sencillo y sin servidor propio. |
| Estilos | **Tailwind CSS** | Facilita replicar el diseño oscuro con verde lima de las capturas. |
| App instalable | **PWA** (vite-plugin-pwa) | Se añade a la pantalla de inicio del móvil como si fuera nativa. |
| Datos y login | **Supabase** (Postgres + Auth) | Sincroniza móvil y ordenador; el plan gratuito sobra para un usuario. |
| Gráficas | Recharts | Ligera y suficiente para la evolución por ejercicio. |
| Hosting | **Vercel** o GitHub Pages | Despliegue automático en cada push. |
| Tests | Vitest + Playwright | Lógica (cálculos) y flujos principales. |

Alternativa más simple: guardar todo en el propio navegador (IndexedDB con Dexie), sin login ni backend. Es más rápido de montar, pero los datos se quedan en un solo dispositivo. Se puede empezar así y migrar a Supabase después.

## 6. Estructura del repositorio (prevista)

```
RodGyM/
├── docs/            plan, decisiones, capturas de diseño
├── public/          iconos PWA, manifest
├── src/
│   ├── app/         rutas y layout
│   ├── features/
│   │   ├── calendar/    vista mensual + resumen
│   │   ├── day/         vista del día + registro de series
│   │   ├── routine/     editor de plantillas y split
│   │   └── progress/    historial y gráficas por ejercicio
│   ├── lib/         cliente de datos, cálculos (1RM, % cumplido)
│   └── ui/          componentes comunes (chips, tarjetas, barras)
├── supabase/        migraciones SQL
└── tests/
```

## 7. Fases

1. **Fase 0 — Base**: proyecto Vite + TS + Tailwind, tema oscuro, PWA, despliegue vacío.
2. **Fase 1 — Rutina**: catálogo de ejercicios, plantillas de día, split semanal. Cargar mi rutina actual.
3. **Fase 2 — Calendario**: vista mensual, intensidades, estados y resumen "X de N días".
4. **Fase 3 — Registro**: vista del día, series con peso/reps, sugerencia del último peso, cardio.
5. **Fase 4 — Progreso**: historial, récords, 1RM estimado y gráficas.
6. **Fase 5 — Sincronización**: Supabase + login (si se empieza en local).
7. **Fase 6 — Extras**: progresión automática, temporizador, exportación.

## 8. Decisiones pendientes

- ¿Datos solo en el móvil (más simple) o sincronizados con login (Supabase)?
- ¿Un día "a medias" cuenta para el % cumplido?
- Unidades: kg (y ¿también lb?).
- ¿La intensidad sigue un patrón fijo por bloque o la pongo a mano día a día?
- Lista completa de ejercicios de cada día para precargar la rutina.

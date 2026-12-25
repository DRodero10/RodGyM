# Recorridos de prueba · RodGyM

Ruta base: `http://localhost:4173/RodGyM/`. Empieza siempre con los datos del navegador borrados, salvo que el recorrido diga otra cosa.

## 1. Primer uso y rutina de ejemplo · básico
- Pasos: abrir la app → el Calendario muestra "Aún no tienes rutina" → botón hacia Rutina → "Cargar rutina de ejemplo" → volver al Calendario.
- Esperado: el calendario muestra los días con nombre (Pecho + run, Espalda…) y colores Pesado/Moderado/Suave; resumen "X de N días entrenados"; la barra inferior se ve entera y funciona.
- Ficheros: src/features/calendar/CalendarPage.tsx, src/features/routine/FirstUse.tsx, src/data/seed.ts

## 2. Registrar un entreno en Hoy · básico
- Pasos: con la rutina de ejemplo, pestaña Hoy → abrir el primer ejercicio → escribir kg (con coma, p. ej. 62,5) y reps → ✓ → "+ serie" → completar otra serie → volver al Calendario.
- Esperado: las series quedan guardadas; barra de progreso avanza; el día sale ◐ (a medias) en el calendario; el teclado no tapa el campo activo.
- Ficheros: src/features/day/DayPage.tsx, src/features/day/ExerciseCard.tsx, src/features/day/sessionRepo.ts

## 3. Borrar series y estado del día · básico
- Pasos: en Hoy, borrar la serie 1, luego la del medio y la última (✕); doble toque rápido en ✓ y en ✕; marcar "Hecho" y volver a pulsarlo para desmarcar.
- Esperado: los campos se vacían al borrar; nunca se duplican series; el estado manual se marca y desmarca; sin series el día queda sin marca en el calendario; la app no se queda bloqueada.
- Ficheros: src/features/day/ExerciseCard.tsx, src/features/day/sessionRepo.ts

## 4. Instalar en la pantalla de inicio y abrir sin conexión · básico
- Pasos: instalar (Chrome: menú → Instalar app / Añadir a pantalla de inicio; Safari: Compartir → Añadir a pantalla de inicio) → abrir desde el icono → repetir 1 y 2 → sin conexión (Android: quitar `adb reverse`; iOS: parar el servidor al final) → cerrar y reabrir.
- Esperado: icono y nombre "RodGyM"; abre sin barra del navegador; respeta muesca y barra inferior; sin conexión abre con la fuente Plus Jakarta Sans y se puede registrar y borrar una serie.
- Ficheros: vite.config.ts, index.html, src/pwa.ts, public/

## 5. Cardio y día de descanso
- Pasos: en un día con "+ run", tocar Minutos y salir sin escribir; escribir minutos y km; vaciarlos. Rutina → Semana → poner hoy en Descanso → Hoy → "entrenar igualmente" eligiendo un día → registrar una serie → "Volver a descanso".
- Esperado: tocar sin escribir no marca el día; los valores se guardan y se borran; "Volver a descanso" pide confirmación y conserva el historial.
- Ficheros: src/features/day/DayPage.tsx, src/features/day/sessionRepo.ts

## 6. Navegar entre días y meses
- Pasos: en Hoy, pulsar › diez veces seguidas rápido y luego ‹; en el Calendario, cambiar de mes, entrar a un día de otro mes y volver atrás (botón/gesto atrás); "Volver a hoy".
- Esperado: la cabecera con la fecha nunca desaparece; cada día muestra sus propios datos; al volver atrás se conserva el mes.
- Ficheros: src/features/day/DayPage.tsx, src/features/calendar/CalendarPage.tsx, src/features/calendar/grid.ts

## 7. Editor de rutina a mano
- Pasos: Borrar rutina actual → "Crear mi rutina a mano" → renombrar el día, marcar cardio → "+ Añadir ejercicio" (buscar, filtrar por grupo) → crear un ejercicio propio → cambiar series/reps/RIR/descanso/nota → ↑/↓ dentro del grupo → quitar uno → volver → recargar.
- Esperado: el buscador aparece a la vista y con foco; los cambios persisten; series/reps fuera de rango se corrigen con aviso; ↑/↓ mueven la tarjeta.
- Ficheros: src/features/routine/DayEditor.tsx, src/features/routine/ExercisePicker.tsx, src/features/routine/controls.tsx, src/features/routine/routineData.ts

## 8. Lista de días, semana y bloques
- Pasos: crear dos días, reordenarlos, intentar crear uno con nombre repetido, borrar uno (cancelar y confirmar). Pestaña Semana: asignar días. Pestaña Bloque: rotar intensidades, crear un bloque futuro, verlo y borrarlo.
- Esperado: nombre repetido no permitido; borrar deja ese día como Descanso; chips del bloque sin solapes; el bloque futuro aparece en la lista y pide confirmación al borrar.
- Ficheros: src/features/routine/DayList.tsx, src/features/routine/SplitEditor.tsx, src/features/routine/BlockEditor.tsx

## 9. Importar y exportar rutina
- Pasos: Rutina → Importar rutina → pegar el JSON de prueba de config.md → Revisar → Reemplazar mi rutina; repetir con "Añadir a mi rutina"; pegar un JSON sin "nombre" en un ejercicio; Exportar mi rutina.
- Esperado: vista previa con "nuevo" en los ejercicios fuera del catálogo; tras añadir aparece "(2)"; el JSON inválido muestra el error con su ruta sin romper; la exportación descarga `rodgym-rutina.json`.
- Ficheros: src/features/routine/ImportRoutine.tsx, src/data/routineFile.ts

## 10. Borrar rutina y copia de seguridad
- Pasos: con historial (recorrido 2 hecho), Rutina → "Borrar rutina actual" → "Guardar copia completa antes de borrar" → marcar "Borrar también mi historial" → Sí, borrar → primer uso → Copia de seguridad → Restaurar copia con el archivo descargado.
- Esperado: el borrado no deja la app bloqueada; tras restaurar vuelven días, semana, bloques e historial; el calendario vuelve a mostrar las marcas.
- Ficheros: src/features/routine/ClearRoutine.tsx, src/features/routine/Backup.tsx, src/data/backup.ts

## 11. Nombres largos y textos
- Pasos: crear un día y un ejercicio propio con 60 caracteres sin espacios → ver Rutina, Hoy y Calendario, en vertical y (tablet) en horizontal.
- Esperado: sin desplazamiento horizontal; la barra inferior siempre visible y pulsable.
- Ficheros: src/features/day/ExerciseCard.tsx, src/features/day/DayPage.tsx, src/index.css, src/app/Layout.tsx

## 12. Aviso de versión nueva (modo completo)
- Pasos: con la app instalada y abierta, recompilar con un cambio visible y servir en el mismo puerto → volver a la app.
- Esperado: aparece "Hay una versión nueva · Actualizar"; al pulsarlo muestra "Actualizando…" y carga la versión nueva sin perder datos; si se cierra el aviso, reaparece al volver a la app.
- Ficheros: src/pwa.ts, src/ui/Toast.tsx, vite.config.ts

## Estrés (modo completo)
- Toques rápidos repetidos en ✓, ✕, "+ serie", ↑/↓, Borrar y Sí, borrar.
- Girar la tablet en mitad de la edición y con el teclado abierto.
- Mandar la app a segundo plano 1 minuto y volver; bloquear y desbloquear la pantalla.
- Cerrar la app justo después de "Sí, borrar" y reabrir.

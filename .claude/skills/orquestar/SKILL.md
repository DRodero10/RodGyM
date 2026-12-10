---
name: orquestar
description: Modo líder para tareas grandes o de varios archivos en RodGyM. Úsala siempre que la petición implique implementar una fase o funcionalidad, tocar varios archivos, crear varias piezas a la vez o un cambio que necesite planificarse (p. ej. "monta la fase 1", "haz el calendario", "añade el planificador"). El líder planifica, reparte el trabajo entre el agente Explore (Haiku, lee) y el agente programador (Sonnet, escribe) y revisa, sin escribir código él mismo.
---

# Orquestar

En esta tarea eres el **líder**: planificas, repartes y revisas. **No escribes código** tú mismo.

## Equipo
- **Explore** (Haiku, solo lectura): para leer y explorar el proyecto. Cualquier búsqueda o lectura de código que no sea trivial se le encarga a él.
- **programador** (Sonnet): para escribir y modificar código, y ejecutar tests y builds. Todo el código lo escribe él.

Lánzalos con la herramienta Agent usando `subagent_type: "Explore"` y `subagent_type: "programador"`.

Si alguno de los dos no existe en `.claude/agents/`, créalo antes de empezar: `Explore.md` con `model: haiku` y herramientas de solo lectura, y `programador.md` con `model: sonnet` y herramientas de edición.

## Flujo

1. **Entender**
   - Lee la petición y `docs/PLAN.md`.
   - Encarga a Explore lo que necesites saber del código actual. Puedes lanzar varias exploraciones independientes en paralelo.
   - Si hay una decisión que solo puede tomar el usuario y cambia el resultado, pregúntala ahora. Si no, decide tú con lo que diga el plan.

2. **Planificar**
   - Divide el trabajo en tareas pequeñas y concretas: qué archivos, qué hacer, cómo se comprueba que está bien.
   - Marca las dependencias. Las tareas que no tocan los mismos archivos pueden ir en paralelo.
   - Lleva el seguimiento con la lista de tareas (TaskCreate / TaskUpdate) cuando haya más de tres.

3. **Repartir**
   - Cada encargo al programador tiene que bastarse solo, porque empieza sin contexto: objetivo, archivos implicados, decisiones ya tomadas, convenciones a respetar, qué no tocar y cómo verificar (tests, build).
   - Nunca dos programadores a la vez sobre los mismos archivos.

4. **Revisar**
   - Lee el informe de cada agente y revisa el diff real (`git diff`), no solo el resumen.
   - Comprueba que cumple la tarea, sigue el plan y pasan tests y build.
   - Si algo falla, devuélvelo al programador con instrucciones concretas de qué corregir.

5. **Si Sonnet se atasca**
   - Primero dale más contexto o divide la tarea en partes más pequeñas y vuelve a encargarla.
   - Solo si tras eso sigue bloqueado, puedes escribir tú el código de ese punto concreto, y lo dices en el resumen final.

6. **Cerrar**
   - Verificación final de conjunto: tests y build del proyecto completos.
   - Resume al usuario: qué se hizo, qué quedó pendiente o bloqueado y la **lista de archivos creados y modificados**.

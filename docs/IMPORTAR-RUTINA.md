# Pasar tu rutina a RodSalud con una IA

¿Tienes tu rutina en unas notas, en una foto o en un PDF? Con una IA (ChatGPT, Claude, Gemini…) puedes convertirla en un archivo que RodSalud entiende, sin escribir nada a mano.

## Pasos

1. **Copia el prompt** de la sección siguiente (botón de copiar del bloque de código).
2. **Pégalo en la IA** y, en el mismo mensaje o justo después, añade tu rutina: escribe el texto, pega tus notas o adjunta una foto o un PDF.
3. **Descarga el archivo `mi-rutina.json`** que te dé la IA. Si no puede crear archivos, te dará el texto en un bloque de código: cópialo entero.
4. **En RodSalud**: pestaña **Rutina → Importar rutina** → elige el archivo o pega el texto → **Revisar** → **Importar**.
5. **Revisa y ajusta** en el editor. Si la IA no asignó días de la semana, hazlo en la pestaña **Semana**.

## El prompt

````text
Convierte mi rutina de gimnasio al formato "rodgym-rutina" para importarla en la app RodSalud.

REGLAS
- Responde SOLO con JSON válido: sin comentarios, sin comas finales, sin texto antes ni después.
- Si puedes crear archivos, entrégamelo como archivo descargable llamado mi-rutina.json. Si no puedes, ponlo en un único bloque de código ```json.
- Nombres de ejercicios en español. Corrige las erratas evidentes (p. ej. "Press Blanca" → "Press banca").
- "4x10" significa series 4, repsMin 10, repsMax 10. "3x8-12" significa series 3, repsMin 8, repsMax 12.
- Si un ejercicio da dos opciones ("X o Y"), elige la primera o la marcada como preferible y pon la otra en "nota".
- Los isométricos (plancha, etc.) llevan "unidad": "segundos" (repsMin/repsMax son segundos).
- Incluye "semana" SOLO si te digo qué días entreno. Si no, no pongas "semana".
- Si falta información importante (por ejemplo, no se entiende un ejercicio o cuántas series), pregúntame antes de generar el JSON.

FORMATO
{
  "formato": "rodgym-rutina",
  "version": 1,
  "nombre": "Rutina 4x10",
  "dias": [
    {
      "nombre": "Pecho y Pierna",
      "cardio": false,
      "ejercicios": [
        {
          "nombre": "Press banca",
          "variante": "Barra",
          "grupo": "Pecho",
          "series": 4,
          "repsMin": 10,
          "repsMax": 10,
          "rir": 2,
          "descansoSeg": 90,
          "unidad": "reps",
          "nota": "o con mancuernas"
        }
      ]
    }
  ],
  "semana": {
    "lunes": "Pecho y Pierna",
    "martes": null,
    "miercoles": null,
    "jueves": null,
    "viernes": null,
    "sabado": null,
    "domingo": null
  }
}

CAMPOS
- Obligatorios: "formato" (siempre "rodgym-rutina"), "version" (siempre 1), "dias" (al menos 1), en cada día "nombre" y "ejercicios" (al menos 1), y en cada ejercicio "nombre". Los nombres (de días, ejercicios y variantes) tienen como máximo 60 caracteres.
- Opcionales y su valor por defecto: "nombre" de la rutina; "cardio" false; "variante" (Barra, Mancuerna, Polea, Máquina, Peso corporal…); "grupo"; "series" 3 (1–20); "repsMin" 8 y "repsMax" 12 (1–100; si solo sabes uno, pon el mismo en los dos); "rir" 2 (repeticiones en reserva, 0–10); "descansoSeg" 90 (0–900); "unidad" "reps" o "segundos"; "nota" (texto libre).
- "grupo" debe ser exactamente uno de: Pecho, Espalda, Hombro, Bíceps, Tríceps, Cuádriceps, Femoral, Glúteo, Gemelo, Abdomen, Cardio.
- "semana": claves lunes, martes, miercoles, jueves, viernes, sabado, domingo (sin tildes). Cada valor es el nombre EXACTO de un día de "dias", o null si es descanso.

Mi rutina:
(pega aquí tu rutina o adjunta la foto/PDF)
````

## Referencia de campos

| Campo | ¿Obligatorio? | Valor / por defecto |
|---|---|---|
| `formato` | Sí | `"rodgym-rutina"` |
| `version` | Sí | `1` |
| `nombre` | No | Nombre de la rutina |
| `dias` | Sí | Lista con al menos 1 día |
| `dias[].nombre` | Sí | Nombre del día |
| `dias[].cardio` | No | `false` |
| `dias[].ejercicios` | Sí | Lista con al menos 1 ejercicio |
| `ejercicio.nombre` | Sí | Nombre en español |
| `ejercicio.variante` | No | Barra, Mancuerna, Polea… |
| `ejercicio.grupo` | No | Pecho, Espalda, Hombro, Bíceps, Tríceps, Cuádriceps, Femoral, Glúteo, Gemelo, Abdomen o Cardio. Si no coincide, se usa el del catálogo |
| `ejercicio.series` | No | `3` (1–20) |
| `ejercicio.repsMin` / `repsMax` | No | `8` / `12` (1–100); si das solo uno, el otro se iguala |
| `ejercicio.rir` | No | `2` (0–10), repeticiones en reserva |
| `ejercicio.descansoSeg` | No | `90` (0–900) |
| `ejercicio.unidad` | No | `"reps"` (por defecto) o `"segundos"` |
| `ejercicio.nota` | No | Texto libre |
| `semana` | No | `lunes`…`domingo` (`miercoles`, `sabado` sin tilde): nombre exacto de un día o `null` |

- Esquema formal: [`rutina.schema.json`](rutina.schema.json)
- Ejemplo completo: el que aparece dentro del prompt de arriba.

## Problemas frecuentes

- **"Falta un campo" o "JSON no válido"**: la IA añadió texto fuera del JSON o se dejó un campo obligatorio. Pídele: *"Devuélvelo de nuevo solo como JSON válido en el formato rodgym-rutina"*. Si pegaste el texto, asegúrate de copiarlo entero, de `{` a `}` (si viene dentro de ```json no pasa nada).
- **Ejercicios marcados como "nuevos"**: la app empareja cada ejercicio por nombre y variante con su catálogo (sin tener en cuenta tildes, mayúsculas ni plurales). Si no lo encuentra, lo crea como ejercicio propio. No es un error; puedes renombrarlo o cambiarlo en el editor.
- **Un grupo muscular no se reconoce**: usa solo los de la lista. Si no coincide, la app usa el del catálogo.
- **Los días de la semana no aparecen**: si no dijiste qué días entrenas, la IA no los incluye. Asígnalos en la pestaña **Semana**.
- **Un día de `semana` no se asigna**: el nombre debe ser idéntico al de un día de `dias`.

## Privacidad

Tu rutina se guarda **solo en tu dispositivo**; RodSalud no tiene servidor ni cuentas. Lo que pegues o adjuntes en la IA lo procesa ese servicio según su propia política de privacidad, así que no incluyas datos personales que no quieras compartir (para convertir una rutina no hacen falta).

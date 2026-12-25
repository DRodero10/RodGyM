# Configuración de pruebas móviles · RodGyM

## App
- Tipo: PWA (React + Vite + Dexie/IndexedDB, vite-plugin-pwa con registerType 'prompt').
- Plataformas: Android (Chrome) e iOS (Safari). No hay APK ni .app.
- Id de la app: `com.android.chrome` en Android; Safari (`com.apple.mobilesafari`) en iOS.
- Rutas con HashRouter y base `/RodGyM/`: p. ej. `http://localhost:4173/RodGyM/#/rutina`.

## Compilar y servir (producción, con service worker)
```bash
npm ci
npm test
npm run build
npx vite preview --port 4173 --strictPort --host
```
- Dirección en los dispositivos: `http://localhost:4173/RodGyM/`.
- Android: `adb -s <id> reverse tcp:4173 tcp:4173`.
- Sin backend: todos los datos viven en el navegador (IndexedDB). No hace falta API ni usuarios.

## Datos de prueba
- Cada probador empieza con los datos del navegador borrados.
- Datos de ejemplo: Rutina → "Cargar rutina de ejemplo".
- Archivo de rutina de prueba (para importar pegando el texto):
```json
{"formato":"rodgym-rutina","version":1,"nombre":"QA","dias":[{"nombre":"Torso","ejercicios":[{"nombre":"Press banca","variante":"Barra","grupo":"Pecho","series":4,"repsMin":8,"repsMax":10},{"nombre":"Elevaciones frontales","variante":"Mancuerna","grupo":"Hombro"}]},{"nombre":"Pierna","cardio":true,"ejercicios":[{"nombre":"Sentadilla","variante":"Barra"},{"nombre":"Plancha","unidad":"segundos","repsMin":30,"repsMax":45}]}],"semana":{"lunes":"Torso","miercoles":"Pierna"}}
```
- Usuarios de prueba: no hay cuentas. Para distinguir a cada probador, usa un nombre de día distinto (p. ej. "QA-pixel", "QA-ipad").

## Dispositivos
| Nombre | Plataforma | Tipo |
|---|---|---|
| qa-pixel | Android | móvil |
| qa-tablet | Android | tablet |
| qa-iphone | iOS | móvil |
| qa-ipad | iOS | tablet |

- A la vez: 2.

## Prohibido
- `drodero10.github.io` (la app publicada en producción).
- `github.com/DRodero10/RodGyM` para cualquier acción que escriba (push, issues, PR).

## Dónde se prueba (preferencia del autor)
- Siempre en el ordenador del autor (MacBook con Android Studio / Xcode), conectando la sesión por Remote Control a la carpeta del proyecto, y lanzando allí emuladores y probadores.
- Si no se puede (el ordenador no está conectado o no ofrece la carpeta a la sesión), no se prueba en otro sitio por cuenta propia: se explica qué falla y se ofrecen alternativas (arreglar la conexión, dispositivos remotos de la nube, o Playwright con emulación móvil como prueba parcial) y se espera a que el autor elija.
- Modo automático activado (`.qa-movil/auto`): tras cada cambio en lo listado en `vigilar`, pasar qa-movil:probar en modo `cambios`.

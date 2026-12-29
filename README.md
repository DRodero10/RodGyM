# RodSalud

👉 **Pruébala aquí: <https://drodero10.github.io/RodGyM/>**

App de salud (web pensada para el móvil y APK de Android): entreno, agua, medicación, sueño y pasos.

- **Ver tu día de un vistazo** (pestaña **Inicio**): la semana, el entreno de hoy, el agua, la medicación (y el aparato dental) y, en Android, los pasos y el sueño de tu reloj.
- **Controlar los días que vas al gimnasio**: (pestaña **Calendario**) calendario mensual con lo planificado frente a lo hecho.
- **Tu rutina, a tu manera**: créala a mano o deja que el planificador te genere una según tus días, tu objetivo (fuerza, músculo, perder grasa…), tu nivel y tu material.
- **Registrar el peso que levantas**: peso y repeticiones por serie, historial y récords por ejercicio.

Se publica con **GitHub Pages** y **tus datos se guardan solo en tu dispositivo** (sin cuentas ni servidor).

> Estado: **Fases 0–3 hechas** (base, rutina manual, calendario y registro del día). Pendiente: planificador automático, progreso y copias de seguridad.
> El plan completo está en [`docs/PLAN.md`](docs/PLAN.md).

Pestañas: **Inicio** (hoy y la semana), **Calendario** (el mes), **Rutina** y **Progreso**.

El tema es claro por defecto; en **Rutina → Ajustes → Tema** puedes elegir Claro, Oscuro o Según el móvil. En Android, los avisos de las tomas suenan a su hora exacta; los de agua pueden llegar unos minutos tarde.

## Medicación y aparato dental

En **Inicio → Medicación → Añadir** puedes apuntar una **medicación** o un **aparato dental** (férulas invisibles o retenedor).

- En el aparato, cada hora es para **ponértelo** o **quitártelo**. Hay dos plantillas para empezar: retenedor de noche y férulas tras las comidas.
- En Android, el aviso trae el botón **Hecho** y suena a su hora.
- Con las férulas puedes pedir un aviso para **cambiar de férula** cada N días (14 por defecto), a las 09:00; al cambiarla, pulsa **Ya la he cambiado**.

## Pasos y sueño del reloj

Solo en la app de Android (8.0 o posterior). RodSalud no habla con el reloj: lee lo que hay en **Health Connect**. Con un Galaxy Watch:

1. El reloj sincroniza con **Samsung Health** en el móvil.
2. En Samsung Health → **Ajustes → Health Connect**, permite que escriba **Pasos** y **Sueño**. En Android 13 o anterior, instala antes [Health Connect](https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata).
3. En RodSalud → **Inicio**, pulsa **Conectar con Health Connect** y permite leer Pasos y Sueño.

El objetivo de pasos (8.000) se cambia tocándolo en la tarjeta. «Anoche» es el sueño entre las 18:00 de ayer y las 14:00 de hoy. Si no salen datos, abre Samsung Health para que sincronice. Para retirar el permiso: Health Connect → Permisos de aplicaciones → RodSalud. Los datos no salen del móvil.

**Historial de pasos y sueño.** Al tocar las tarjetas Pasos o Sueño de Inicio se abre su historial de 7 días, 30 días o 3 meses: resumen (medias, mejor día, racha de objetivo, horas medias de acostarse y levantarse, fases), gráfico, tabla y lista día a día. RodSalud guarda en el móvil un resumen por día (hasta 400), así que sigue viéndose aunque Health Connect ya no devuelva esos datos; se borra desde Privacidad. Para leer datos de más de un mes antes de conectar hay que conceder el permiso de historial de Health Connect, disponible solo en versiones recientes.

## Apuntar las series

- El peso sale relleno con el de la última vez; las repeticiones, con **Rutina → Ajustes → Repeticiones por defecto** (10 si no lo cambias). Los ejercicios por tiempo salen con los segundos de la rutina.
- Ajusta con **− / +** (2,5 kg, 1 repetición o 5 segundos) o escribe el número, y pulsa **✓** para guardar la serie.

## Si no puedes ir un día

- **Cambiar entreno** (en la vista de cualquier día): elige qué tipo de día haces esa fecha, o Descanso. Solo cambia ese día; **Volver al plan** lo deshace. Lo ya apuntado se conserva en el historial.
- **Modo de planificación** (**Rutina → Semana**):
  - **Por días de la semana** (por defecto): cada día tiene su entreno. En un día sin entrenar, de esta semana, **Aplazar al próximo día** lo pasa a hoy (o a mañana si es el de hoy) y corre los siguientes hasta un día de descanso. Si no queda descanso antes del domingo, el último se pierde y se avisa. Se puede deshacer.
  - **En orden**: toca el siguiente tipo de día al último que hiciste. Si fallas, pasa al próximo día de gimnasio. El orden es el de la pestaña **Días**; la semana solo marca qué días vas.

## Instalar en Android

1. Descarga **`rodgym.apk`** desde [Releases](https://github.com/DRodero10/RodGyM/releases) (la release *Última versión* es la de `main`; las `v*`, las numeradas).
2. Ábrelo en el móvil. Android pedirá permitir **instalar apps de origen desconocido** a la app desde la que lo abres (navegador o gestor de archivos): acéptalo.
3. Instala y abre RodSalud.

La app de Android guarda sus datos aparte de la web. Para pasarlos: en la web, **Rutina → Guardar copia completa**; en la app, **Rutina → Restaurar copia** y elige ese archivo. En la app, al guardar una copia se abre el menú de compartir: elige Drive, Archivos, etc.

**Actualizaciones:** la app avisa sola en Inicio cuando hay una versión nueva (lo comprueba al abrirla o al volver a ella, como mucho cada 15 minutos). Pulsa **Descargar**, se abre el navegador, baja el APK y ábrelo: se instala encima. También puedes mirarlo a mano en **Rutina → Buscar actualizaciones**, donde sale la versión instalada. Para comprobarlo, la app solo pide a GitHub los datos públicos de la release; no envía nada tuyo.

Las actualizaciones **se instalan encima** y conservan los datos solo si están firmadas con la misma clave. Si Android dice que la app no se ha instalado porque entra en conflicto con la que ya hay, la firma es distinta: guarda una copia completa antes de desinstalar, porque al desinstalar se borran los datos.

## Pasar tu rutina con una IA

¿Tienes tu rutina en unas notas, una foto o un PDF? Pídele a una IA (ChatGPT, Claude, Gemini…) que la convierta al formato de RodSalud y pásala a la app con **Rutina → Importar rutina**.
Guía y prompt listo para copiar: [`docs/IMPORTAR-RUTINA.md`](docs/IMPORTAR-RUTINA.md).

## Desarrollo

Requiere Node 22.

```bash
npm install      # instalar dependencias
npm run dev      # servidor de desarrollo (http://localhost:5173/RodGyM/)
npm test         # tests (Vitest)
npm run build    # comprobación de tipos + build de producción en dist/
npm run preview  # servir el build en local
```

Se publica en GitHub Pages con GitHub Actions al hacer push a `main` (activa Pages con "GitHub Actions" como origen).

### Android (Capacitor)

```bash
npm run build:android   # web en dist-android/ (sin service worker) y copia al proyecto android/
npx cap open android    # abrir en Android Studio (para compilar hacen falta Java 21 y el SDK de Android)
```

El workflow [`android.yml`](.github/workflows/android.yml) compila el APK en cada push a `main` y en las etiquetas `v*`, y lo publica en Releases. La versión es la de `package.json`.

Para firmar siempre con la misma clave, crea un keystore una sola vez, **guárdalo en un sitio seguro** (no en el repositorio) y añade estos secretos en *Settings → Secrets and variables → Actions*:

```bash
keytool -genkeypair -v -keystore rodgym.jks -alias rodgym -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 rodgym.jks   # valor de ANDROID_KEYSTORE_BASE64
```

`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`rodgym`) y `ANDROID_KEY_PASSWORD` (la misma que la del keystore). Sin ellos el APK sale firmado con una clave de debug distinta en cada ejecución.

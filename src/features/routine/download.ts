import { Capacitor } from '@capacitor/core'
import { toast } from '../../ui/toastStore'

const SHARE_TITLE = 'Guardar copia de RodSalud'

/**
 * Guarda un archivo JSON: en la web lo descarga; en la app Android abre el menú de compartir.
 * Devuelve false si se cierra ese menú sin elegir destino.
 */
export async function downloadFile(name: string, content: string): Promise<boolean> {
  if (Capacitor.isNativePlatform()) return shareFile(name, content)

  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return true
}

/** El WebView de Android ignora `<a download>` con un Blob: se escribe en la caché y se comparte. */
async function shareFile(name: string, content: string): Promise<boolean> {
  const [{ Directory, Encoding, Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ])
  const { uri } = await Filesystem.writeFile({
    path: name,
    data: content,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  })
  try {
    await Share.share({ title: SHARE_TITLE, dialogTitle: SHARE_TITLE, files: [uri] })
  } catch (e) {
    // Así lo notifica el plugin cuando se cierra el menú: no es un fallo.
    if (!(e instanceof Error) || !/cancel/i.test(e.message)) throw e
    toast('No se ha guardado la copia')
    return false
  }
  return true
}

import type { CapacitorConfig } from '@capacitor/cli'
// Tipos de la configuración de cada plugin.
import type {} from '@capacitor/local-notifications'
import type {} from '@capacitor/splash-screen'
import type {} from '@capacitor/status-bar'

// Fondo del tema claro, el de por defecto (--bg en src/index.css). Con el oscuro lo cambia src/native.ts.
const BACKGROUND = '#f4f5f1'

const config: CapacitorConfig = {
  appId: 'io.github.drodero10.rodgym',
  appName: 'RodSalud',
  webDir: 'dist-android',
  backgroundColor: BACKGROUND,
  plugins: {
    // Android 15+ dibuja a pantalla completa: los márgenes llegan a la web como env(safe-area-inset-*)
    // o, en WebView antiguos, se aplican de forma nativa. "LIGHT" = iconos oscuros.
    SystemBars: { insetsHandling: 'css', style: 'LIGHT', initialViewportFitValueHint: 'cover' },
    // En Android 14 o anterior la barra de estado es opaca, del color del fondo.
    StatusBar: { style: 'LIGHT', overlaysWebView: false, backgroundColor: BACKGROUND },
    // Avisos de agua y pastillas: icono blanco de res/drawable, teñido con el verde del tema.
    LocalNotifications: { smallIcon: 'ic_stat_rodgym', iconColor: '#147a3c' },
    // La app lo oculta al montarse; los 3 s son el tope por si algo falla.
    SplashScreen: { launchShowDuration: 3000, launchAutoHide: true, backgroundColor: BACKGROUND },
  },
}

export default config

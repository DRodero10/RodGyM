import type { CapacitorConfig } from '@capacitor/cli'
// Tipos de la configuración de cada plugin.
import type {} from '@capacitor/local-notifications'
import type {} from '@capacitor/splash-screen'
import type {} from '@capacitor/status-bar'

// Color de fondo del tema (--color-bg en src/index.css).
const BACKGROUND = '#0e120f'

const config: CapacitorConfig = {
  appId: 'io.github.drodero10.rodgym',
  appName: 'RodGyM',
  webDir: 'dist-android',
  backgroundColor: BACKGROUND,
  plugins: {
    // Android 15+ dibuja a pantalla completa: los márgenes llegan a la web como env(safe-area-inset-*)
    // o, en WebView antiguos, se aplican de forma nativa. "DARK" = iconos claros.
    SystemBars: { insetsHandling: 'css', style: 'DARK', initialViewportFitValueHint: 'cover' },
    // En Android 14 o anterior la barra de estado es opaca, del color del fondo.
    StatusBar: { style: 'DARK', overlaysWebView: false, backgroundColor: BACKGROUND },
    // Avisos de agua y pastillas: icono blanco de res/drawable, teñido con el verde del tema.
    LocalNotifications: { smallIcon: 'ic_stat_rodgym', iconColor: '#c6f432' },
    // La app lo oculta al montarse; los 3 s son el tope por si algo falla.
    SplashScreen: { launchShowDuration: 3000, launchAutoHide: true, backgroundColor: BACKGROUND },
  },
}

export default config

/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// La web se publica en https://<usuario>.github.io/RodGyM/.
// El modo "android" (npm run build:android) genera dist-android para el APK de Capacitor.
export default defineConfig(({ mode }) => {
  const android = mode === 'android'
  return {
    base: android ? './' : '/RodGyM/',
    build: { outDir: android ? 'dist-android' : 'dist' },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // En el APK no hay service worker: los archivos ya van dentro. El módulo virtual sigue existiendo.
        disable: android,
        // La versión nueva espera y la app la ofrece con un aviso (src/pwa.ts).
        registerType: 'prompt',
        injectRegister: false,
        // woff2: la fuente también tiene que estar disponible sin conexión.
        workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
        includeAssets: ['icon.svg'],
        manifest: {
          name: 'RodSalud',
          short_name: 'RodSalud',
          description: 'Tu salud en un sitio: entreno, agua, medicación, sueño y pasos.',
          lang: 'es',
          theme_color: '#f4f5f1',
          background_color: '#f4f5f1',
          display: 'standalone',
          start_url: '/RodGyM/',
          scope: '/RodGyM/',
          icons: [
            { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
          ],
        },
      }),
    ],
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    },
  }
})

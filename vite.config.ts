/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Se publica en https://<usuario>.github.io/RodGyM/
export default defineConfig({
  base: '/RodGyM/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // La versión nueva espera y la app la ofrece con un aviso (src/pwa.ts).
      registerType: 'prompt',
      injectRegister: false,
      // woff2: la fuente también tiene que estar disponible sin conexión.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'RodGyM',
        short_name: 'RodGyM',
        description: 'Calendario, rutina y registro de pesos del gimnasio.',
        lang: 'es',
        theme_color: '#0e120f',
        background_color: '#0e120f',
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
})

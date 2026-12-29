import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'logo-aeers/apple-touch-icon.png',
        'logo-aeers/favicon.ico',
        'logo-aeers/favicon-32.png',
        'logo-aeers/favicon-48.png'
      ],
      manifest: {
        name: 'AEERS Sokone',
        short_name: 'AEERS',
        description: "Application de l'Amicale des étudiants de Sokone",
        lang: 'fr',
        theme_color: '#0B2A6F',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/logo-aeers/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/logo-aeers/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/logo-aeers/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: []
      }
    })
  ]
})

import { fileURLToPath } from 'node:url'

// Dibaca saat build, karena beranda dan manifest PWA sudah jadi sebelum server berjalan.
const appName = process.env.NUXT_APP_NAME?.trim() || 'ClassTime'
const title = `${appName} | Jadwal kuliah`
// Konfigurasi web Firebase untuk notifikasi push. Ikut terbawa ke service worker, jadi dibaca saat build juga.
const firebase = {
  apiKey: process.env.NUXT_PUBLIC_FIREBASE_API_KEY?.trim() || '',
  projectId: process.env.NUXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || '',
  messagingSenderId: process.env.NUXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
  appId: process.env.NUXT_PUBLIC_FIREBASE_APP_ID?.trim() || '',
  vapidKey: process.env.NUXT_PUBLIC_FIREBASE_VAPID_KEY?.trim() || ''
}
const description = 'Jadwal kuliah, tugas, dan kontak dosen untuk satu kelas.'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({

  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    'nuxt-auth-utils',
    '@vite-pwa/nuxt'
  ],

  devtools: {
    enabled: true
  },

  app: {
    head: {
      title,
      meta: [
        { name: 'description', content: description },
        { name: 'apple-mobile-web-app-title', content: appName },
        { name: 'twitter:card', content: 'summary' },
        { property: 'og:site_name', content: appName },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    public: {
      appName,
      firebase
    }
  },

  routeRules: {
    // Hampir semua halaman dirender di browser. Panduan isinya tetap, jadi HTML-nya dibuat saat build.
    '/**': { ssr: false },
    '/': { prerender: true },
    '/guide': { ssr: true, prerender: true }
  },

  experimental: {
    // Panduan tidak memuat data, jadi tidak perlu berkas _payload.json terpisah
    payloadExtraction: false
  },

  compatibilityDate: '2026-06-30',

  nitro: {
    preset: import.meta.env.CF_PAGES !== '1' ? 'cloudflare-module' : undefined,
    experimental: {
      asyncContext: true,
      tasks: true,
      wasm: true
    },
    // Jadwalnya harus sama dengan triggers.crons di wrangler.jsonc
    scheduledTasks: {
      '* * * * *': ['push:tick']
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  fonts: {
    families: [
      { name: 'Hanken Grotesk', provider: 'google', weights: [400, 500, 600, 700] },
      { name: 'Gabarito', provider: 'google', weights: [500, 600, 700] }
    ]
  },

  icon: {
    serverBundle: 'local',
    clientBundle: {
      scan: true,
      sizeLimitKb: 512
    },
    provider: 'iconify'
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: appName,
      short_name: appName,
      lang: 'id',
      description,
      theme_color: '#12142e',
      background_color: '#12142e',
      display: 'standalone',
      orientation: 'portrait-primary',
      start_url: '/',
      scope: '/',
      icons: [
        {
          src: '/pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png'
        },
        {
          src: '/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png'
        },
        {
          src: '/maskable-icon-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable'
        }
      ]
    },
    strategies: 'buildSW',
    buildSW: {
      swSrc: fileURLToPath(new URL('./app/service-worker/sw.ts', import.meta.url)),
      globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2}'],
      define: {
        __PUSH_CONFIG__: firebase // objek apa adanya, karena plugin PWA sudah mengubahnya menjadi JSON
      }
    },
    client: {
      installPrompt: true
    },
    devOptions: {
      enabled: false,
      suppressWarnings: true,
      type: 'module'
    }
  }
})

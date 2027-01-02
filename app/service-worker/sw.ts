/// <reference lib="webworker" />
import { initializeApp } from 'firebase/app'
import { getMessaging, onBackgroundMessage } from 'firebase/messaging/sw'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'
import { clientsClaim } from 'workbox-core'
import { ExpirationPlugin } from 'workbox-expiration'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute, type PrecacheEntry } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { CacheFirst, NetworkFirst } from 'workbox-strategies'
import { isPushConfigured, showPushNotification, type PushConfig } from '../utils/push'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<PrecacheEntry | string> }
/** Diisi saat build, lihat `pwa.buildSW.define` di nuxt.config.ts */
declare const __PUSH_CONFIG__: PushConfig

self.skipWaiting()
clientsClaim()

// Situs tanpa koneksi --------------------------------------------------------

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
registerRoute(new NavigationRoute(createHandlerBoundToURL('/'), { denylist: [/^\/media\//] }))

registerRoute(({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/') && !/^\/api\/(admins|ai|auth)/.test(url.pathname), new NetworkFirst({
  cacheName: 'classtime-api-cache',
  networkTimeoutSeconds: 3,
  plugins: [
    new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    new CacheableResponsePlugin({ statuses: [0, 200] })
  ]
}))

// Gambar di rincian. Isinya tidak pernah berubah, karena setiap unggahan mendapat nama baru.
registerRoute(({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/media/'), new CacheFirst({
  cacheName: 'classtime-media-cache',
  plugins: [
    new ExpirationPlugin({ maxEntries: 60, purgeOnQuotaError: true }),
    new CacheableResponsePlugin({ statuses: [200] })
  ]
}))

// Notifikasi -----------------------------------------------------------------

self.addEventListener('notificationclick', (event) => {
  const url: unknown = event.notification.data?.url
  if (typeof url !== 'string') return
  event.notification.close()
  event.waitUntil(openPage(url))
})

/** Memakai tab beranda yang sudah terbuka. Tab lain dibiarkan, karena bisa berisi formulir yang belum disimpan. */
async function openPage(url: string) {
  const target = new URL(url, self.location.origin)
  const tabs = await self.clients.matchAll({ type: 'window' })
  const tab = tabs.find(client => new URL(client.url).pathname === target.pathname)
  if (!tab) return await self.clients.openWindow(target.href)

  await tab.focus()
  const opened = await tab.navigate(target.href).catch(() => null)
  opened?.postMessage({ type: 'push-opened' })
}

if (isPushConfigured(__PUSH_CONFIG__)) {
  const messaging = getMessaging(initializeApp(__PUSH_CONFIG__))
  // Hanya dipanggil saat tidak ada halaman yang terlihat. Selebihnya ditangani plugins/push.client.ts.
  onBackgroundMessage(messaging, ({ data }) => showPushNotification(self.registration, data))
}

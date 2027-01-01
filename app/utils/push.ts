/** Konfigurasi web Firebase. Nilainya memang publik. */
export interface PushConfig {
  apiKey: string
  projectId: string
  messagingSenderId: string
  appId: string
  vapidKey: string
}

export function isPushConfigured(config: PushConfig): boolean {
  return Boolean(config.apiKey && config.projectId && config.messagingSenderId && config.appId && config.vapidKey)
}

/** Dipakai halaman dan service worker */
export async function showPushNotification(registration: ServiceWorkerRegistration, data?: Record<string, string>): Promise<void> {
  if (!data?.title) return
  await registration.showNotification(data.title, {
    body: data.body,
    tag: data.tag,
    icon: '/pwa-192x192.png',
    lang: 'id',
    data: { url: data.url || '/' }
  })
}

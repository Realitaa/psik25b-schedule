import type { EventHandlerRequest, H3Event } from 'h3'
import { pushRateLimiter } from './rate-limiter'

/** Menjalankan pengumuman setelah respons dikirim. Kegagalannya tidak membatalkan penyimpanan. */
export function announceLater(event: H3Event<EventHandlerRequest>, announce: () => Promise<void>): void {
  event.waitUntil(announce().catch(err => console.error('[Push] Notifikasi gagal dikirim', err)))
}

export function limitPushRequests(event: H3Event<EventHandlerRequest>): void {
  const ip = getRequestHeader(event, 'cf-connecting-ip') || 'lokal'
  pushRateLimiter.check(ip, 120, 60 * 1000, 'Terlalu banyak permintaan. Coba lagi sebentar lagi.')
}

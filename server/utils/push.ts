import type { EventHandlerRequest, H3Event } from 'h3'
import { getClientIp } from './auth'
import { pushRateLimiter } from './rate-limiter'

/** Menjalankan pengumuman setelah respons dikirim. Kegagalannya tidak membatalkan penyimpanan. */
export function announceLater(event: H3Event<EventHandlerRequest>, announce: () => Promise<void>): void {
  event.waitUntil(announce().catch(err => console.error('[Push] Notifikasi gagal dikirim', err)))
}

export function limitPushRequests(event: H3Event<EventHandlerRequest>): void {
  pushRateLimiter.check(getClientIp(event), 120, 60 * 1000, 'Terlalu banyak permintaan. Coba lagi sebentar lagi.')
}

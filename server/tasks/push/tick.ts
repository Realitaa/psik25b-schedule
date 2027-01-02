import { mediaService } from '../../services/media.service'
import { pushService } from '../../services/push.service'
import { loginLimiter } from '../../utils/login-limiter'

const REMINDER_INTERVAL_MINUTES = 5

/**
 * Berjalan tiap menit lewat cron, lihat `scheduledTasks` di nuxt.config.ts.
 * Pekerjaan berkala lain menumpang di sini, karena paket gratis Cloudflare membatasi 5 cron per akun.
 */
export default defineTask({
  meta: { name: 'push:tick', description: 'Menyiapkan pengingat dan mengirim antrean notifikasi, lalu membersihkan data lama' },
  async run() {
    const now = new Date()
    if (now.getMinutes() % REMINDER_INTERVAL_MINUTES === 0) {
      await pushService.queueReminders(now)
    }
    await pushService.deliver(now)
    if (now.getMinutes() === 0) {
      await pushService.cleanUp(now)
      await loginLimiter.cleanUp(now)
    }
    // 03.01 WIB, di luar menit pengingat dan pembersihan lain
    if (now.getUTCHours() === 20 && now.getUTCMinutes() === 1) await mediaService.cleanUp(now)
    return { result: 'ok' }
  }
})

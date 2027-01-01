import { pushService } from '../../services/push.service'
import { loginLimiter } from '../../utils/login-limiter'

const REMINDER_INTERVAL_MINUTES = 5

/** Berjalan tiap menit lewat cron, lihat `scheduledTasks` di nuxt.config.ts */
export default defineTask({
  meta: { name: 'push:tick', description: 'Menyiapkan pengingat dan mengirim antrean notifikasi' },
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
    return { result: 'ok' }
  }
})

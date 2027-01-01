import { requireUser } from '../utils/auth'
import { defineApiHandler } from '../utils/handler'

const PUBLIC_PATHS = ['/api/auth/login', '/api/auth/logout', '/api/auth/setup', '/api/push/device', '/api/push/unregister']

// Semua API yang mengubah data hanya untuk pengurus yang sudah login.
// Pendaftaran notifikasi terbuka, karena mahasiswa tidak punya akun.
export default defineApiHandler(async (event) => {
  const { pathname } = getRequestURL(event)
  if (!pathname.startsWith('/api/') || pathname.startsWith('/api/_') || PUBLIC_PATHS.includes(pathname)) return
  if (['GET', 'HEAD', 'OPTIONS'].includes(event.method)) return
  await requireUser(event)
})

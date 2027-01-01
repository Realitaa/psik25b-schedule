const PUBLIC_PATHS = ['/api/auth/login', '/api/auth/logout']

// Semua API yang mengubah data hanya untuk pengurus yang sudah login
export default defineEventHandler(async (event) => {
  const { pathname } = getRequestURL(event)
  if (!pathname.startsWith('/api/') || pathname.startsWith('/api/_') || PUBLIC_PATHS.includes(pathname)) return
  if (['GET', 'HEAD', 'OPTIONS'].includes(event.method)) return
  await requireUserSession(event, { message: 'Silakan masuk terlebih dahulu' })
})

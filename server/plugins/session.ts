import { findSessionUser } from '../utils/auth'

/** Halaman yang dibuka dengan sesi milik akun yang sudah dihapus langsung dianggap belum masuk */
export default defineNitroPlugin(() => {
  sessionHooks.hook('fetch', async (session, event) => {
    if (session.user && !await findSessionUser(event)) await clearUserSession(event)
  })
})

import { readEnvUsers, seedUsers } from '../seed/users'

declare global {
  var __db_initialized: boolean | undefined
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('request', async (event) => {
    // Skip database seeding if D1 binding is not present (e.g. during prerendering)
    if (!event.context.cloudflare?.env?.DB) return

    // Only run initialization once per instance
    if (globalThis.__db_initialized) return
    globalThis.__db_initialized = true

    try {
      await seedUsers(readEnvUsers(event.context.cloudflare.env as unknown as Record<string, string | undefined>))
    } catch (err) {
      console.error('[Seeder Error]', err)
      // Dicoba lagi di request berikutnya, misalnya setelah database selesai dimigrasi
      globalThis.__db_initialized = false
    }
  })
})

import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createClient, type Client } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { vi } from 'vitest'

const migrationsDir = fileURLToPath(new URL('../../drizzle/', import.meta.url))

/** Menjalankan berkas migrasi asli pada SQLite di memori */
async function migrate(client: Client): Promise<void> {
  const files = readdirSync(migrationsDir).filter(name => name.endsWith('.sql')).sort()
  for (const file of files) {
    await client.executeMultiple(readFileSync(migrationsDir + file, 'utf8'))
  }
}

/** Basis data kosong dengan skema terbaru, dipasang sebagai `db` global seperti di Nitro */
export async function useTestDatabase(): Promise<Client> {
  const client = createClient({ url: ':memory:' })
  await migrate(client)
  vi.stubGlobal('db', drizzle(client))
  return client
}

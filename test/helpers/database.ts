import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createClient, type Client } from '@libsql/client'

const migrationsDir = fileURLToPath(new URL('../../drizzle/', import.meta.url))

/** Menjalankan berkas migrasi asli pada SQLite di memori, dari `from` sampai `to` (inklusif) */
export async function migrate(client: Client, from = 0, to = 9999): Promise<void> {
  const files = readdirSync(migrationsDir).filter(name => name.endsWith('.sql')).sort()
  for (const file of files) {
    const index = Number(file.slice(0, 4))
    if (index < from || index > to) continue
    await client.executeMultiple(readFileSync(migrationsDir + file, 'utf8'))
  }
}

export function createMemoryClient(): Client {
  return createClient({ url: ':memory:' })
}

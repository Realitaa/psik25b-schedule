import { count } from 'drizzle-orm'
import { users } from '../db/schema'
import { hashPassword } from '../lib/password'

interface EnvUser {
  username: string
  password: string
  name: string
}

/** Membaca USER0_*, USER1_*, dan seterusnya sampai ada yang tidak lengkap */
export function readEnvUsers(workerEnv: Record<string, string | undefined> = {}): EnvUser[] {
  const result: EnvUser[] = []
  while (true) {
    const read = (field: string) => {
      const key = `USER${result.length}_${field}`
      return workerEnv[key] || process.env[key]
    }
    const username = read('USERNAME')
    const password = read('PASSWORD')
    if (!username || !password) return result
    result.push({ username, password, name: read('NAME') || username })
  }
}

/**
 * Hanya mengisi tabel yang masih kosong, supaya admin yang sudah dihapus tidak dibuat lagi.
 * Pengguna pertama menjadi superadmin, sisanya admin.
 */
export async function seedUsers(list: EnvUser[]): Promise<void> {
  if (list.length === 0) return
  const existing = await db.select({ total: count() }).from(users).get()
  if (existing && existing.total > 0) return

  const rows = []
  for (const [index, { username, password, name }] of list.entries()) {
    rows.push({
      username,
      name,
      password: await hashPassword(password),
      role: index === 0 ? 'superadmin' as const : 'admin' as const
    })
  }
  // Instance lain bisa saja mengisi di waktu yang sama
  await db.insert(users).values(rows).onConflictDoNothing().run()
  console.log(`[Seeder] ${rows.length} akun dibuat, superadmin: ${rows[0]!.username}`)
}

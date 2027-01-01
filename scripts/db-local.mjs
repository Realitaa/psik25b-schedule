/**
 * Mengisi atau mengosongkan database D1 lokal.
 *
 *   pnpm db:seed:local          isi data contoh, tanggalnya mengikuti hari ini
 *   pnpm db:reset:local         kosongkan, dengan konfirmasi
 *   pnpm db:reset:local --yes   kosongkan tanpa bertanya
 *
 * Hanya menyentuh .wrangler/state di komputer ini. Tidak ada pilihan untuk database produksi.
 */
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { createJiti } from 'jiti'
import { getPlatformProxy } from 'wrangler'

const root = fileURLToPath(new URL('..', import.meta.url))
const command = process.argv[2]
const skipConfirm = process.argv.includes('--yes')

class UserError extends Error {}

async function confirm(question) {
  if (!process.stdin.isTTY) throw new UserError('Tambahkan --yes untuk menjalankan tanpa konfirmasi.')
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await prompt.question(question)
  prompt.close()
  return answer.trim().toLowerCase() === 'ya'
}

async function seed({ sample, reset, users }) {
  const filled = (await reset.countData()).filter(table => table.rows > 0)
  if (filled.length > 0) {
    throw new UserError(`Database lokal sudah berisi data (${filled.map(t => `${t.rows} ${t.label}`).join(', ')}).\nKosongkan dulu dengan: pnpm db:reset:local`)
  }

  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
  const author = await globalThis.db.select({ id: users.id }).from(users).limit(1).get()
  let warnings
  try {
    ({ warnings } = await sample.seedSampleData(today, author?.id ?? null))
  } catch (err) {
    console.error('Seeder berhenti di tengah jalan. Jalankan pnpm db:reset:local sebelum mencoba lagi.')
    throw err
  }

  console.log('Data contoh terisi:')
  for (const { label, rows } of await reset.countData()) console.log(`  ${rows} ${label}`)
  for (const warning of warnings) console.warn(`\n${warning}\nCoba lagi lewat tombol Sinkronkan di halaman Hari libur.`)
  if (!author) console.log('\nBelum ada akun pengurus. Akun dari .env dibuat saat pnpm dev pertama kali dibuka.')
}

async function reset({ reset }) {
  const filled = (await reset.countData()).filter(table => table.rows > 0)
  if (filled.length > 0 && !skipConfirm) {
    console.log('Yang akan dihapus dari database lokal:')
    for (const { label, rows } of filled) console.log(`  ${rows} ${label}`)
    if (!await confirm('Ini tidak bisa dibatalkan. Ketik "ya" untuk melanjutkan: ')) {
      console.log('Dibatalkan, tidak ada yang berubah.')
      return
    }
  }
  await reset.resetData()
  console.log('Database lokal sudah kosong. Akun pengurus tetap ada.')
}

const commands = { seed, reset }
if (!commands[command]) {
  console.error('Pakai: node scripts/db-local.mjs seed | reset [--yes]')
  process.exit(1)
}

const platform = await getPlatformProxy({ configPath: `${root}wrangler.jsonc`, remoteBindings: false })
try {
  const jiti = createJiti(import.meta.url, { alias: { '#shared': `${root}shared` } })
  const { drizzle } = await import('drizzle-orm/d1')
  const schema = await jiti.import('../server/db/schema.ts')

  // Di server keduanya disediakan Nitro
  globalThis.db = drizzle(platform.env.DB, { schema })
  globalThis.$fetch = async (url, { timeout } = {}) => {
    const response = await fetch(url, { signal: timeout ? AbortSignal.timeout(timeout) : undefined })
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)
    return await response.json()
  }

  const migrated = await platform.env.DB.prepare('SELECT name FROM sqlite_master WHERE type = \'table\' AND name = \'push_deliveries\'').first()
  if (!migrated) throw new UserError('Database lokal belum dimigrasi. Jalankan dulu: pnpm db:migrate:local')

  await commands[command]({
    users: schema.users,
    sample: await jiti.import('../server/seed/sample-data.ts'),
    reset: await jiti.import('../server/seed/reset.ts')
  })
} catch (err) {
  console.error(err instanceof UserError ? err.message : err)
  process.exitCode = 1
} finally {
  await platform.dispose()
}

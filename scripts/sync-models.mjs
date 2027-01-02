/**
 * Menyalin model transkripsi dari Hugging Face ke R2, hanya bila belum ada.
 *
 *   pnpm models:sync:local    R2 lokal di .wrangler/state
 *   pnpm models:sync:remote   R2 produksi, dijalankan oleh pnpm run deploy
 *
 * Daftar dan SHA-256-nya ada di shared/asr-models.json. Setelah mengganti isi daftar itu, naikkan `version`,
 * karena perangkat menyimpan model berdasarkan versinya.
 */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { parse } from 'jsonc-parser'

const run = promisify(execFile)
const root = fileURLToPath(new URL('..', import.meta.url))
const isRemote = process.argv.includes('--remote')
if (isRemote === process.argv.includes('--local')) {
  console.error('Pakai: node scripts/sync-models.mjs --local | --remote')
  process.exit(1)
}

const configPath = join(root, isRemote ? 'wrangler.deploy.jsonc' : 'wrangler.jsonc')
const config = parse(await readFile(configPath, 'utf8'))
const bucket = config.r2_buckets.find(({ binding }) => binding === 'CLASSTIME').bucket_name
const { version, source, files } = JSON.parse(await readFile(join(root, 'shared/asr-models.json'), 'utf8'))
const folderKey = `asr-models/${version}`
const marker = `${folderKey}/manifest.json`
const expected = JSON.stringify(files)
const sha256 = data => createHash('sha256').update(data).digest('hex')

const r2 = (action, key, file, ...rest) => run(
  join(root, 'node_modules/.bin/wrangler'),
  ['r2', 'object', action, `${bucket}/${key}`, '--file', file, isRemote ? '--remote' : '--local', '--config', configPath, ...rest],
  { cwd: root }
)

const folder = await mkdtemp(join(tmpdir(), 'classtime-models-'))

/** Isi berkas di R2, atau null bila tidak ada. Gangguan lain tetap menjadi error. */
async function read(key) {
  const file = join(folder, 'stored')
  try {
    await r2('get', key, file)
  } catch (err) {
    if (/does not exist|not found|10007/i.test(`${err.stdout}${err.stderr}`)) return null
    throw err
  }
  return await readFile(file)
}

async function download({ name, size, sha256: hash }) {
  const response = await fetch(source + name, { signal: AbortSignal.timeout(5 * 60_000) })
  if (!response.ok) throw new Error(`${name} tidak bisa diunduh: ${response.status} ${response.statusText}`)
  const data = Buffer.from(await response.arrayBuffer())
  if (data.length !== size || sha256(data) !== hash) throw new Error(`${name} dari Hugging Face tidak sama dengan yang tercatat di shared/asr-models.json`)
  return data
}

try {
  if ((await read(marker))?.toString() === expected) {
    console.log(`Model transkripsi ${version} sudah ada di R2 (${bucket}).`)
  } else {
    for (const file of files) {
      console.log(`Menyalin ${file.name} (${(file.size / 1e6).toFixed(1)} MB) ke R2…`)
      const path = join(folder, file.name)
      await writeFile(path, await download(file))
      await r2('put', `${folderKey}/${file.name}`, path, '--content-type', 'application/gzip')
      await rm(path)
    }
    // Ditulis terakhir, supaya salinan yang terputus diulang
    const path = join(folder, 'manifest.json')
    await writeFile(path, expected)
    await r2('put', marker, path, '--content-type', 'application/json')
    console.log(`Model transkripsi ${version} tersimpan di R2 (${bucket}).`)
  }
} catch (err) {
  console.error(`Model transkripsi belum tersalin ke R2 (${bucket}).`)
  console.error(err.stderr || err.stdout || err.message)
  if (isRemote) console.error('Pastikan bucket-nya sudah dibuat dan token deploy punya izin R2 Storage: Edit. Lihat README.')
  process.exitCode = 1
} finally {
  await rm(folder, { recursive: true, force: true })
}

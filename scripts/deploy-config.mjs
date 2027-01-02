/**
 * Membuat wrangler.deploy.jsonc dari wrangler.jsonc, dengan database milik produksi.
 *
 * Dijalankan oleh `pnpm run deploy`. Di Workers Builds nilainya berasal dari variabel build,
 * di komputer sendiri dari .env. Rahasia tidak ditulis di sini, tetapi disimpan sebagai secret di Worker.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { parse } from 'jsonc-parser'

const read = name => process.env[name]?.trim()

const databaseId = read('DEPLOY_D1_DATABASE_ID')
if (!databaseId) {
  console.error('DEPLOY_D1_DATABASE_ID belum diisi. Salin ID database D1 produksi ke variabel build di Cloudflare, atau ke .env.')
  process.exit(1)
}

const config = parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'))
config.name = read('DEPLOY_WORKER_NAME') || config.name

const database = config.d1_databases.find(({ binding }) => binding === 'DB')
database.database_id = databaseId
database.database_name = read('DEPLOY_D1_DATABASE_NAME') || database.database_name

const bucket = config.r2_buckets.find(({ binding }) => binding === 'ASR_MODELS')
bucket.bucket_name = read('DEPLOY_R2_BUCKET_NAME') || bucket.bucket_name

await writeFile(new URL('../wrangler.deploy.jsonc', import.meta.url), `${JSON.stringify(config, null, 2)}\n`)
console.log(`wrangler.deploy.jsonc dibuat untuk Worker ${config.name}`)

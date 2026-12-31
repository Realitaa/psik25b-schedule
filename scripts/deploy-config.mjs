import { readFile, writeFile } from 'node:fs/promises'
import { parse } from 'jsonc-parser'

const sourcePath = new URL('../wrangler.jsonc', import.meta.url)
const outputPath = new URL('../wrangler.deploy.jsonc', import.meta.url)

const DEPLOY_D1_DATABASE_ID = process.env.DEPLOY_D1_DATABASE_ID
const DEPLOY_D1_DATABASE_NAME = process.env.DEPLOY_D1_DATABASE_NAME || 'psik25b-db'
const NUXT_APP_SECRET = process.env.NUXT_APP_SECRET

if (!DEPLOY_D1_DATABASE_ID) {
  throw new Error('Missing DEPLOY_D1_DATABASE_ID environment variable!')
}

// Kunci penyegel sesi login. Tidak ada nilai bawaan karena repositori ini publik.
if (!NUXT_APP_SECRET || NUXT_APP_SECRET.length < 32) {
  throw new Error('Missing NUXT_APP_SECRET environment variable (min 32 characters)! Generate one with: openssl rand -base64 32')
}

const source = await readFile(sourcePath, 'utf8')
const config = parse(source)

// Override D1 database config with production settings
if (config.d1_databases && config.d1_databases[0]) {
  config.d1_databases[0].database_id = DEPLOY_D1_DATABASE_ID
  config.d1_databases[0].database_name = DEPLOY_D1_DATABASE_NAME
}

// Inject runtime variables for Cloudflare Worker
if (!config.vars) {
  config.vars = {}
}
config.vars.NUXT_APP_SECRET = NUXT_APP_SECRET

await writeFile(outputPath, JSON.stringify(config, null, 2), 'utf8')
console.log('wrangler.deploy.jsonc successfully generated!')

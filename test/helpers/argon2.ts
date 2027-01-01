import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { argon2id, setWASMModules } from 'argon2-wasm-edge'

const require = createRequire(import.meta.url)
const compile = (name: string) => new WebAssembly.Module(readFileSync(require.resolve(`argon2-wasm-edge/wasm/${name}.wasm`)))

/** Pengganti app/utils/argon2.ts, yang mengunduh modulnya lewat jaringan */
export async function loadArgon2id(): Promise<typeof argon2id> {
  await setWASMModules({ argon2WASM: compile('argon2'), blake2bWASM: compile('blake2b') })
  return argon2id
}

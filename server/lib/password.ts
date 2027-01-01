import { argon2id, argon2Verify, setWASMModules } from 'argon2-wasm-edge'
// Modul statis: Cloudflare Workers melarang kompilasi WebAssembly saat berjalan
import argon2WASM from 'argon2-wasm-edge/wasm/argon2.wasm?module'
import blake2bWASM from 'argon2-wasm-edge/wasm/blake2b.wasm?module'

const ARGON2_OPTIONS = {
  memorySize: 19456, // KiB
  iterations: 2,
  parallelism: 1,
  hashLength: 32
}

let ready: Promise<void> | undefined
const loadWasm = () => ready ??= setWASMModules({ argon2WASM, blake2bWASM })

/** Hash Argon2id, misalnya `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>` */
export async function hashPassword(password: string): Promise<string> {
  await loadWasm()
  return await argon2id({
    ...ARGON2_OPTIONS,
    password,
    salt: crypto.getRandomValues(new Uint8Array(16)),
    outputType: 'encoded'
  })
}

/** Hash bcrypt dari sebelum pindah ke Argon2. Diganti saat pemiliknya berhasil masuk. */
export function isLegacyHash(hash: string): boolean {
  return /^\$2[aby]\$/.test(hash)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (isLegacyHash(hash)) {
    const { default: bcrypt } = await import('bcryptjs')
    return await bcrypt.compare(password, hash)
  }
  if (!hash.startsWith('$argon2id$')) return false

  await loadWasm()
  return await argon2Verify({ password, hash })
}

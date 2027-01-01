import { argon2id, setWASMModules } from 'argon2-wasm-edge'
import argon2Url from 'argon2-wasm-edge/wasm/argon2.wasm?url'
import blake2bUrl from 'argon2-wasm-edge/wasm/blake2b.wasm?url'

const compile = async (url: string) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Modul Argon2 gagal dimuat: ${response.status}`)
  return await WebAssembly.compile(await response.arrayBuffer())
}

let ready: Promise<void> | undefined

/** Modulnya baru diunduh saat pertama kali dipakai */
export async function loadArgon2id(): Promise<typeof argon2id> {
  ready ??= Promise.all([compile(argon2Url), compile(blake2bUrl)])
    .then(([argon2WASM, blake2bWASM]) => setWASMModules({ argon2WASM, blake2bWASM }))
    .catch((err) => {
      ready = undefined
      throw err
    })
  await ready
  return argon2id
}

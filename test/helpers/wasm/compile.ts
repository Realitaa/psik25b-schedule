import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

/** Di Workers, Nitro yang menyediakan impor `.wasm?module`. Di tes, berkasnya dikompilasi di sini. */
export function compileWasm(path: string): WebAssembly.Module {
  return new WebAssembly.Module(readFileSync(createRequire(import.meta.url).resolve(path)))
}

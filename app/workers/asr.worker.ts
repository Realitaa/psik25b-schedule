/// <reference lib="webworker" />
/**
 * Menjalankan tinyasr (WebAssembly) di luar halaman supaya layarnya tetap lancar.
 * Diadaptasi dari web/index.html di https://github.com/dkaraush/tinyasr (Apache-2.0).
 */
import type { AsrFiles } from '../utils/asr-models'

export type AsrRequest
  = | { type: 'init', files: AsrFiles, language: string }
    | { type: 'audio', samples: Float32Array<ArrayBuffer> }
    | { type: 'finish' }

export interface AsrWord { text: string, join?: boolean }

/** `next` berarti siap menerima potongan berikutnya */
export type AsrResponse
  = | { type: 'next' | 'done' }
    | { type: 'words', words: AsrWord[], position: number }
    | { type: 'error', message: string }

interface TinyAsr {
  memory: WebAssembly.Memory
  tinyasr_alloc: (size: number) => number
  tinyasr_dealloc: (pointer: number, size: number) => void
  tinyasr_load: (model: number, modelSize: number, vad: number, vadSize: number, error: number, errorSize: number) => number
  tinyasr_set_para: (models: number, para: number, paraSize: number, error: number, errorSize: number) => number
  tinyasr_file_new: (models: number, language: number, beam: number, error: number, errorSize: number) => number
  tinyasr_file_push: (file: number, samples: number, count: number) => void
  tinyasr_file_next: (file: number) => number
  tinyasr_file_position: (file: number) => number
  tinyasr_file_finish: (file: number) => void
}

declare const self: DedicatedWorkerGlobalScope

const DEFAULT_BEAM = 0
const ERROR_SIZE = 512
let asr: TinyAsr
let recording = 0

const reply = (message: AsrResponse) => self.postMessage(message)
const memory = () => new Uint8Array(asr.memory.buffer) // dibuat ulang, karena memorinya bisa membesar

function readText(pointer: number): string {
  const bytes = memory()
  return new TextDecoder().decode(bytes.subarray(pointer, bytes.indexOf(0, pointer)))
}

function withBytes<T>(bytes: Uint8Array, use: (pointer: number, size: number) => T): T {
  const pointer = asr.tinyasr_alloc(bytes.length)
  memory().set(bytes, pointer)
  try {
    return use(pointer, bytes.length)
  } finally {
    asr.tinyasr_dealloc(pointer, bytes.length)
  }
}

/** Fungsi tinyasr menghasilkan 0 bila gagal, dan menulis alasannya */
function create(make: (error: number, size: number) => number): number {
  return withBytes(new Uint8Array(ERROR_SIZE), (error, size) => {
    const pointer = make(error, size)
    if (!pointer) throw new Error(readText(error) || 'tinyasr gagal dimulai')
    return pointer
  })
}

async function init({ wasm, speech, vad, paragraphs }: AsrFiles, language: string) {
  const { instance } = await WebAssembly.instantiate(wasm, { env: { now: () => performance.now() / 1000 } })
  asr = instance.exports as unknown as TinyAsr
  const models = withBytes(new Uint8Array(speech), (speechAt, speechSize) =>
    withBytes(new Uint8Array(vad), (vadAt, vadSize) =>
      create((error, size) => asr.tinyasr_load(speechAt, speechSize, vadAt, vadSize, error, size))))
  // Pemisah paragraf hanya pelengkap, jadi kegagalannya diabaikan
  withBytes(new Uint8Array(paragraphs), (at, size) =>
    withBytes(new Uint8Array(ERROR_SIZE), (error, errorSize) => asr.tinyasr_set_para(models, at, size, error, errorSize)))
  recording = withBytes(new TextEncoder().encode(`${language}\0`), at =>
    create((error, size) => asr.tinyasr_file_new(models, at, DEFAULT_BEAM, error, size)))
}

function sendWords() {
  for (let result = asr.tinyasr_file_next(recording); result; result = asr.tinyasr_file_next(recording)) {
    reply({ type: 'words', words: JSON.parse(readText(result)), position: asr.tinyasr_file_position(recording) })
  }
}

self.onmessage = async ({ data }: MessageEvent<AsrRequest>) => {
  try {
    if (data.type === 'init') {
      await init(data.files, data.language)
      reply({ type: 'next' })
    } else if (data.type === 'audio') {
      const { buffer, byteOffset, byteLength, length } = data.samples
      withBytes(new Uint8Array(buffer, byteOffset, byteLength), at => asr.tinyasr_file_push(recording, at, length))
      sendWords()
      reply({ type: 'next' })
    } else {
      asr.tinyasr_file_finish(recording)
      sendWords()
      reply({ type: 'done' })
    }
  } catch (err) {
    reply({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}

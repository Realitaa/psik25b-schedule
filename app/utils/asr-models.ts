import manifest from '#shared/asr-models.json'

export type AsrLanguage = 'id' | 'en'

export const ASR_LANGUAGES: Array<{ value: AsrLanguage, label: string }> = [
  { value: 'id', label: 'Bahasa Indonesia' },
  { value: 'en', label: 'Bahasa Inggris' }
]

const SPEECH_MODELS: Record<AsrLanguage, string> = { id: 'id-ms.tzf.gz', en: 'en-ru-uk.tzf.gz' }
const CACHE_PREFIX = 'classtime-asr-'
const CACHE_NAME = `${CACHE_PREFIX}${manifest.version}`

export interface AsrFiles {
  wasm: ArrayBuffer
  speech: ArrayBuffer
  vad: ArrayBuffer
  paragraphs: ArrayBuffer
}

/** Penyimpanan tetap di perangkat. Tidak ada di alamat http selain localhost. */
async function openModelCache(): Promise<Cache | null> {
  try {
    // Supaya browser tidak menghapusnya saat penyimpanan menipis. Boleh ditolak.
    await navigator.storage?.persist?.()
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) await caches.delete(name)
    }
    return await caches.open(CACHE_NAME)
  } catch {
    return null
  }
}

async function gunzip(data: Blob): Promise<ArrayBuffer> {
  return await new Response(data.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

async function download(url: string, size: number, signal: AbortSignal, onBytes: (bytes: number) => void): Promise<Blob> {
  const response = await fetch(url, { signal })
  if (!response.ok || !response.body) {
    throw new Error(response.status === 404 ? 'Model transkripsi belum ada di server' : 'Model transkripsi gagal diunduh')
  }
  const parts: BlobPart[] = []
  let received = 0
  const reader = response.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
    received += value.length
    onBytes(value.length)
  }
  if (received !== size) throw new Error('Unduhan model terputus. Coba lagi.')
  return new Blob(parts)
}

/** Versi relaxed SIMD lebih cepat, tetapi belum didukung semua browser */
async function loadWasm(signal: AbortSignal): Promise<ArrayBuffer> {
  for (const name of ['tinyasr-relaxed', 'tinyasr']) {
    const response = await fetch(`/asr/${name}.wasm`, { signal })
    if (!response.ok) throw new Error('Mesin transkripsi gagal dimuat')
    const wasm = await response.arrayBuffer()
    if (WebAssembly.validate(wasm)) return wasm
  }
  throw new Error('Browser ini belum mendukung transkripsi. Perbarui dulu browsernya.')
}

/** `onProgress` hanya dipanggil bila ada yang harus diunduh */
export async function loadAsrFiles(language: AsrLanguage, signal: AbortSignal, onProgress: (received: number, total: number) => void): Promise<AsrFiles> {
  const cache = await openModelCache()
  const files = [SPEECH_MODELS[language], 'silero_vad.onnx.gz', 'tinypar.tpar.gz']
    .map(name => manifest.files.find(file => file.name === name)!)
    .map(file => ({ ...file, url: `/asr/models/${manifest.version}/${file.name}` }))

  const stored = await Promise.all(files.map(async ({ url, size }) => {
    const blob = await (await cache?.match(url))?.blob()
    return blob?.size === size ? blob : null
  }))
  const total = files.reduce((sum, { size }, i) => stored[i] ? sum : sum + size, 0)
  let received = 0

  const [wasm, speech, vad, paragraphs] = await Promise.all([
    loadWasm(signal),
    ...files.map(async ({ url, size }, i) => {
      if (stored[i]) return await gunzip(stored[i])
      const blob = await download(url, size, signal, bytes => onProgress(received += bytes, total))
      // Penyimpanan penuh tidak menggagalkan transkripsi, hanya membuatnya diunduh lagi lain kali
      await cache?.put(url, new Response(blob)).catch(() => {})
      return await gunzip(blob)
    })
  ])
  return { wasm, speech: speech!, vad: vad!, paragraphs: paragraphs! }
}

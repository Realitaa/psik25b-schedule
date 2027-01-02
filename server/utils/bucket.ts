import { AppException } from './exceptions'

/** Bagian dari API R2 yang dipakai situs ini */
export interface Bucket {
  get: (key: string) => Promise<{ body: ReadableStream, size: number } | null>
  put: (key: string, value: Uint8Array, options: { httpMetadata: { contentType: string } }) => Promise<unknown>
  delete: (keys: string[]) => Promise<void>
  list: (options: { prefix: string, cursor?: string }) => Promise<{
    objects: Array<{ key: string, uploaded: Date }>
    truncated: boolean
    cursor?: string
  }>
}

/** Di luar request, misalnya di cron, Nitro menaruh binding Workers di globalThis.__env__ */
export function getBucket(): Bucket {
  let env: unknown
  try {
    env = useEvent().context.cloudflare?.env
  } catch {
    env = (globalThis as { __env__?: unknown }).__env__
  }
  const bucket = (env as { CLASSTIME?: Bucket } | undefined)?.CLASSTIME
  if (!bucket) throw new AppException('Penyimpanan berkas belum disiapkan di server', 500)
  return bucket
}

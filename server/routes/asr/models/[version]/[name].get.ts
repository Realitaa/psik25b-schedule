import manifest from '#shared/asr-models.json'
import { requireUser } from '../../../../utils/auth'
import { NotFoundException } from '../../../../utils/exceptions'
import { defineApiHandler } from '../../../../utils/handler'

interface ModelBucket {
  get: (key: string) => Promise<{ body: ReadableStream, size: number } | null>
}

/**
 * Model transkripsi dari R2. Tidak di bawah /api/, karena service worker menyimpan semua GET /api/
 * sendiri, sedangkan model disimpan oleh app/utils/asr-models.ts.
 */
export default defineApiHandler(async (event) => {
  await requireUser(event)
  const { version, name } = getRouterParams(event)
  const isListed = version === manifest.version && manifest.files.some(file => file.name === name)
  const bucket = event.context.cloudflare?.env?.ASR_MODELS as ModelBucket | undefined
  const object = isListed ? await bucket?.get(`${version}/${name}`) : null
  if (!object) throw new NotFoundException('Model transkripsi belum ada di server')

  setResponseHeaders(event, {
    // Bukan Content-Encoding, supaya berkasnya sampai apa adanya dan kemajuannya bisa dihitung
    'Content-Type': 'application/octet-stream',
    'Content-Length': object.size,
    'Cache-Control': 'private, max-age=31536000, immutable, no-transform'
  })
  return object.body
})

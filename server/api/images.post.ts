import { MAX_IMAGE_BYTES } from '#shared/utils/media'
import { mediaService } from '../services/media.service'
import { requireUser } from '../utils/auth'
import { ValidationException } from '../utils/exceptions'
import { defineApiHandler } from '../utils/handler'
import { uploadRateLimiter } from '../utils/rate-limiter'

/** Isi permintaan adalah berkas gambarnya, tanpa formulir */
export default defineApiHandler(async (event) => {
  const user = await requireUser(event)
  uploadRateLimiter.check(`upload:${user.id}`, 60, 10 * 60 * 1000, 'Terlalu banyak gambar diunggah. Coba lagi beberapa menit lagi.')
  if (Number(getRequestHeader(event, 'content-length')) > MAX_IMAGE_BYTES) throw new ValidationException('Gambar maksimal 5 MB')
  const body = await readRawBody(event, false)
  if (!body?.length) throw new ValidationException('Gambar belum dipilih')
  return await mediaService.saveImage(new Uint8Array(body))
})

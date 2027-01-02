import { mediaService } from '../../services/media.service'
import { defineApiHandler } from '../../utils/handler'

/** Terbuka untuk umum, karena mahasiswa membaca rincian tanpa akun */
export default defineApiHandler(async (event) => {
  const { body, size, type } = await mediaService.openImage(getRouterParam(event, 'name') || '')
  setResponseHeaders(event, {
    'Content-Type': type,
    'Content-Length': size,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff'
  })
  return body
})

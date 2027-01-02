import { findMediaNames, getMediaUrl, isMediaName, MAX_IMAGE_BYTES, MEDIA_TYPES } from '#shared/utils/media'
import { eventRepository, type EventRepository } from '../repositories/event.repository'
import { getBucket } from '../utils/bucket'
import { NotFoundException, ValidationException } from '../utils/exceptions'

const FOLDER = 'images/'
const DELETE_LIMIT = 1000 // batas R2 untuk sekali hapus
/** Cukup lama untuk formulir yang dibiarkan terbuka */
const UNUSED_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

/** Dari isi berkasnya, karena nama dan Content-Type bisa diisi apa saja oleh pengirim */
function detectExtension(bytes: Uint8Array): string | null {
  const text = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end))
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'jpg'
  if (text(0, 8) === '\x89PNG\r\n\x1A\n') return 'png'
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp'
  if (['GIF87a', 'GIF89a'].includes(text(0, 6))) return 'gif'
  return null
}

export class MediaService {
  constructor(private readonly eventRepo: EventRepository = eventRepository) {}

  async saveImage(bytes: Uint8Array): Promise<{ url: string }> {
    if (bytes.length > MAX_IMAGE_BYTES) throw new ValidationException('Gambar maksimal 5 MB')
    const extension = detectExtension(bytes)
    if (!extension) throw new ValidationException('Gambar harus berformat JPG, PNG, WebP, atau GIF')
    const name = `${crypto.randomUUID()}.${extension}`
    await getBucket().put(FOLDER + name, bytes, { httpMetadata: { contentType: MEDIA_TYPES[extension]! } })
    return { url: getMediaUrl(name) }
  }

  async openImage(name: string) {
    const object = isMediaName(name) ? await getBucket().get(FOLDER + name) : null
    if (!object) throw new NotFoundException('Gambar tidak ditemukan')
    return { body: object.body, size: object.size, type: MEDIA_TYPES[name.split('.')[1]!]! }
  }

  /** Menghapus gambar yang tidak dipakai rincian mana pun: batal disimpan, diganti, atau datanya sudah dihapus */
  async cleanUp(now: Date): Promise<number> {
    const bucket = getBucket()
    const old: string[] = []
    let cursor: string | undefined
    do {
      const page = await bucket.list({ prefix: FOLDER, cursor })
      old.push(...page.objects.filter(({ uploaded }) => now.getTime() - uploaded.getTime() > UNUSED_MAX_AGE_MS).map(({ key }) => key))
      cursor = page.truncated ? page.cursor : undefined
    } while (cursor)
    if (old.length === 0) return 0

    // Dibaca setelah daftar berkas, supaya rincian yang baru disimpan ikut terhitung
    const used = new Set((await this.eventRepo.findDescriptionsWithMedia()).flatMap(findMediaNames).map(name => FOLDER + name))
    const unused = old.filter(key => !used.has(key))
    for (let i = 0; i < unused.length; i += DELETE_LIMIT) await bucket.delete(unused.slice(i, i + DELETE_LIMIT))
    return unused.length
  }
}

export const mediaService = new MediaService()

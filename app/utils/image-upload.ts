import { MAX_IMAGE_BYTES } from '#shared/utils/media'

const MAX_SIDE = 1920
const QUALITY = 0.85

const toBlob = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, QUALITY))

/** Foto ponsel diperkecil sebelum dikirim. Data lokasi dan kameranya ikut terbuang. */
async function shrinkImage(file: Blob): Promise<Blob> {
  if (file.type === 'image/gif') return file // supaya tetap bergerak
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    const webp = await toBlob(canvas, 'image/webp')
    if (webp?.type === 'image/webp') return webp
    // Browser yang tidak bisa membuat WebP. JPEG tidak mengenal transparan, jadi dasarnya putih.
    context.globalCompositeOperation = 'destination-over'
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    const jpeg = await toBlob(canvas, 'image/jpeg')
    if (jpeg) return jpeg
  } catch {
    // Ditangani di bawah
  } finally {
    URL.revokeObjectURL(url)
  }
  throw new Error('Gambar ini tidak bisa dibaca browser')
}

/** Mengembalikan alamat gambarnya */
export async function uploadImage(file: Blob): Promise<string> {
  const body = await shrinkImage(file)
  if (body.size > MAX_IMAGE_BYTES) throw new Error('Gambar maksimal 5 MB')
  const { url } = await $fetch<{ url: string }>('/api/images', { method: 'POST', body, headers: { 'Content-Type': body.type } })
  return url
}

const EMBEDDED_IMAGE = /(?<=\ssrc=")data:image\/[^"]+(?=")/g

/** Gambar base64 dari data lama, atau yang ikut tertempel dari aplikasi lain, diunggah lalu diganti alamatnya */
export async function uploadEmbeddedImages(html: string, upload = uploadImage): Promise<string> {
  const urls = new Map<string, string>()
  for (const source of new Set(html.match(EMBEDDED_IMAGE))) {
    urls.set(source, await upload(await (await fetch(source)).blob()))
  }
  return html.replace(EMBEDDED_IMAGE, source => urls.get(source)!)
}

export const withoutEmbeddedImages = (html: string) => html.replace(EMBEDDED_IMAGE, '')

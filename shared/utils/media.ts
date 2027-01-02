export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export const MEDIA_TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' }

const NAME = `[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\\.(?:${Object.keys(MEDIA_TYPES).join('|')})`
const NAME_PATTERN = new RegExp(`^${NAME}$`)

export const isMediaName = (name: string) => NAME_PATTERN.test(name)
export const getMediaUrl = (name: string) => `/media/${name}`
/** Semua nama gambar yang dipakai di sebuah rincian */
export const findMediaNames = (html: string) => [...html.matchAll(new RegExp(`/media/(${NAME})`, 'g'))].map(match => match[1]!)

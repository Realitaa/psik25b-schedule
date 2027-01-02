import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Client } from '@libsql/client'
import { mediaService } from '../../server/services/media.service'
import { findMediaNames, MAX_IMAGE_BYTES } from '../../shared/utils/media'
import { useTestDatabase } from '../helpers/database'

const bytes = (text: string) => Uint8Array.from(text, char => char.charCodeAt(0))
const PNG = bytes('\x89PNG\r\n\x1A\nisi')
const now = new Date('2027-01-20T03:00:00+07:00')
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
const name = (n: number, extension = 'webp') => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000.${extension}`

describe('MediaService', () => {
  let client: Client
  let stored: Map<string, Date>
  const bucket = {
    get: vi.fn(async (key: string) => stored.has(key) ? { body: 'isi', size: 3 } : null),
    put: vi.fn(async (key: string, _value: Uint8Array, _options: object) => stored.set(key, now)),
    delete: vi.fn(async (keys: string[]) => keys.forEach(key => stored.delete(key))),
    // Dua berkas per halaman
    list: vi.fn(async ({ prefix, cursor = '0' }: { prefix: string, cursor?: string }) => {
      const all = [...stored].filter(([key]) => key.startsWith(prefix)).map(([key, uploaded]) => ({ key, uploaded }))
      const end = Number(cursor) + 2
      return { objects: all.slice(Number(cursor), end), truncated: end < all.length, cursor: String(end) }
    })
  }

  beforeEach(async () => {
    client = await useTestDatabase()
    await client.executeMultiple(`
      INSERT INTO semesters (id, number, is_active) VALUES (1, 3, 1);
      INSERT INTO subjects (id, semester_id, name) VALUES (1, 1, 'Basis Data');
    `)
    stored = new Map()
    vi.clearAllMocks()
    vi.stubGlobal('__env__', { CLASSTIME: bucket })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    client.close()
  })

  it.each([
    ['jpg', bytes('\xFF\xD8\xFF\xE0'), 'image/jpeg'],
    ['png', PNG, 'image/png'],
    ['webp', bytes('RIFF1234WEBPVP8 '), 'image/webp'],
    ['gif', bytes('GIF89a'), 'image/gif']
  ])('stores a %s by its content', async (extension, content, contentType) => {
    const { url } = await mediaService.saveImage(content)
    expect(url).toMatch(new RegExp(`^/media/[0-9a-f-]{36}\\.${extension}$`))
    expect(bucket.put).toHaveBeenCalledWith(url.replace('/media/', 'images/'), content, { httpMetadata: { contentType } })
    expect((await mediaService.openImage(url.replace('/media/', ''))).type).toBe(contentType)
  })

  it.each(['<svg xmlns="http://www.w3.org/2000/svg">', '<html><script>', 'RIFF1234WAVE', ''])('refuses %j', async (content) => {
    await expect(mediaService.saveImage(bytes(content))).rejects.toThrow('harus berformat')
    expect(bucket.put).not.toHaveBeenCalled()
  })

  it('refuses files over 5 MB', async () => {
    const large = new Uint8Array(MAX_IMAGE_BYTES + 1)
    large.set(PNG)
    await expect(mediaService.saveImage(large)).rejects.toThrow('maksimal 5 MB')
  })

  it.each(['../asr-models/v1/manifest.json', 'asr-models/v1/id-ms.tzf.gz', `${name(1)}/..`, `x${name(1)}`, name(1, 'svg'), ''])('never reads outside the images: %j', async (path) => {
    await expect(mediaService.openImage(path)).rejects.toThrow('tidak ditemukan')
    expect(bucket.get).not.toHaveBeenCalled()
  })

  it('deletes old images that no description uses', async () => {
    const used = [name(1), name(2)]
    await client.execute({ sql: 'INSERT INTO events (subject_id, title, description) VALUES (1, \'a\', ?)', args: [used.map(n => `<img src="/media/${n}">`).join('')] })
    for (const n of used) stored.set(`images/${n}`, daysAgo(30))
    for (const n of [3, 4, 5]) stored.set(`images/${name(n)}`, daysAgo(8))
    stored.set(`images/${name(6)}`, daysAgo(6))
    stored.set('asr-models/v1/manifest.json', daysAgo(90))

    expect(await mediaService.cleanUp(now)).toBe(3)
    expect([...stored.keys()]).toEqual([...used, name(6)].map(n => `images/${n}`).concat('asr-models/v1/manifest.json'))
    expect(await mediaService.cleanUp(now)).toBe(0)
  })

  it('deletes nothing when descriptions cannot be read', async () => {
    stored.set(`images/${name(1)}`, daysAgo(30))
    await client.execute('DROP TABLE events')
    await expect(mediaService.cleanUp(now)).rejects.toThrow()
    expect(bucket.delete).not.toHaveBeenCalled()
  })

  it('finds names in any kind of description', () => {
    expect(findMediaNames(`<img src="/media/${name(1)}"><a href="https://x.test/media/${name(2, 'jpg')}">`)).toEqual([name(1), name(2, 'jpg')])
  })
})

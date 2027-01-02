import { describe, expect, it, vi } from 'vitest'
import { createEventForm, getDescriptionProblem } from '../../app/utils/event-form'
import { uploadEmbeddedImages } from '../../app/utils/image-upload'

describe('uploadEmbeddedImages', () => {
  it('uploads each embedded image once and keeps everything else', async () => {
    const upload = vi.fn(async (file: Blob) => `/media/${file.type.split('/')[1]}-${await file.text()}`)
    const html = '<p>data:image/png;base64,eA==</p><img src="data:image/png;base64,YQ=="><img alt="" src="data:image/gif;base64,Yg=="><img src="data:image/png;base64,YQ=="><img src="/media/lama.webp">'
    expect(await uploadEmbeddedImages(html, upload)).toBe('<p>data:image/png;base64,eA==</p><img src="/media/png-a"><img alt="" src="/media/gif-b"><img src="/media/png-a"><img src="/media/lama.webp">')
    expect(upload).toHaveBeenCalledTimes(2)
  })
})

describe('getDescriptionProblem', () => {
  const check = (description: string) => getDescriptionProblem(createEventForm('task', { description }))
  it('blocks unfinished uploads and very long text, but not embedded images', () => {
    expect(check('<p>Halo</p>')).toBe('')
    expect(check('<p><span data-type="image-upload"></span></p>')).toContain('belum selesai')
    expect(check('a'.repeat(1_000_001))).toContain('terlalu panjang')
    expect(check(`<img src="data:image/png;base64,${'a'.repeat(1_500_000)}">`)).toBe('')
  })
})

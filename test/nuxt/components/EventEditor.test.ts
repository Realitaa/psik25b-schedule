import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import EventEditor from '~/components/event/EventEditor.vue'
import { mountInApp } from '../../helpers/app'

const { uploadImage } = vi.hoisted(() => ({ uploadImage: vi.fn() }))
vi.mock('~/utils/image-upload', async original => ({ ...await original<object>(), uploadImage }))

describe('EventEditor', () => {
  let wrapper: VueWrapper
  let unmount: () => void
  const html = () => wrapper.emitted('update:modelValue')?.at(-1)?.[0] as string
  const button = (label: string) => wrapper.findAll('button').find(b => b.text() === label)!

  async function pick() {
    const mounted = await mountInApp(EventEditor, { modelValue: '<p>Halo</p>' })
    wrapper = mounted.wrapper
    unmount = mounted.unmount
    await expect.poll(() => wrapper.find('[contenteditable=true]').exists()).toBe(true)
    const input = wrapper.find<HTMLInputElement>('input[type=file]')
    Object.defineProperty(input.element, 'files', { value: [new File(['a'], 'foto.png', { type: 'image/png' })] })
    await input.trigger('change')
  }
  afterEach(() => {
    unmount()
    uploadImage.mockReset()
  })

  it('shows a placeholder while uploading, then the image', async () => {
    let finish = (_url: string) => {}
    uploadImage.mockReturnValue(new Promise<string>(resolve => finish = resolve))
    await pick()
    await expect.poll(() => wrapper.text()).toContain('Mengunggah foto.png')
    expect(html()).toContain('data-type="image-upload"')
    finish('/media/a.webp')
    await expect.poll(html).toContain('<img src="/media/a.webp"')
    expect(html()).not.toContain('image-upload')
    expect(html()).toContain('Halo')
  })

  it('can retry or remove a failed upload', async () => {
    uploadImage.mockRejectedValueOnce(new Error('putus')).mockRejectedValueOnce(new Error('putus lagi'))
    await pick()
    await expect.poll(() => wrapper.text()).toContain('putus')
    await button('Coba lagi').trigger('click')
    await expect.poll(() => wrapper.text()).toContain('putus lagi')
    await button('Hapus').trigger('click')
    await expect.poll(html).not.toContain('image-upload')
    expect(uploadImage).toHaveBeenCalledTimes(2)
  })
})

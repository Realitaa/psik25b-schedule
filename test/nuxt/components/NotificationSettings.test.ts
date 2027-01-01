import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { PushTopic } from '#shared/types'
import type { PushStatus } from '~/composables/usePushNotifications'
import NotificationSettings from '~/components/schedule/NotificationSettings.vue'

const { push } = vi.hoisted(() => ({
  // Plugin push.client.ts juga memanggilnya saat aplikasi dibuka
  push: { current: { resume: async () => {} } as Record<string, unknown> }
}))
mockNuxtImport('usePushNotifications', () => () => push.current)

describe('NotificationSettings', () => {
  const enable = vi.fn()
  const disable = vi.fn()
  const setTopics = vi.fn()

  beforeEach(() => {
    for (const fn of [enable, disable, setTopics]) fn.mockReset().mockResolvedValue(undefined)
  })

  function mount(status: PushStatus, topics: PushTopic[] = ['schedule', 'task']) {
    push.current = { status: ref(status), busy: ref(false), topics: ref(topics), enable, disable, setTopics, resume: async () => {} }
    return mountSuspended(NotificationSettings)
  }

  it('is hidden until Firebase is configured', async () => {
    expect((await mount('unconfigured')).find('section').exists()).toBe(false)
  })

  it.each([
    ['install', 'Tambah ke Layar Utama'],
    ['unsupported', 'tidak mendukung notifikasi'],
    ['denied', 'diblokir']
  ] as const)('explains %s instead of showing a switch', async (status, text) => {
    const wrapper = await mount(status)
    expect(wrapper.text()).toContain(text)
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
  })

  it('opts in from the switch', async () => {
    const wrapper = await mount('off')
    expect(wrapper.findAll('[role="checkbox"]')).toHaveLength(0)
    await wrapper.find('[role="switch"]').trigger('click')
    expect(enable).toHaveBeenCalledOnce()
  })

  it('opts out, and saves a changed choice in list order', async () => {
    const wrapper = await mount('on')
    const boxes = wrapper.findAll('[role="checkbox"]')
    expect(boxes.map(box => box.attributes('aria-checked'))).toEqual(['true', 'false', 'true', 'false', 'false', 'false'])
    await boxes[1]!.trigger('click')
    await flushPromises()
    expect(setTopics).toHaveBeenCalledWith(['schedule', 'class', 'task'])
    await wrapper.find('[role="switch"]').trigger('click')
    expect(disable).toHaveBeenCalledOnce()
  })

  it('says so when nothing is selected', async () => {
    expect((await mount('on', [])).text()).toContain('Belum ada yang dipilih')
  })
})

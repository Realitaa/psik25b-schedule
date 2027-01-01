import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import GuidePage from '~/pages/guide.vue'
import { GUIDE_SECTIONS } from '~/utils/guide'

// Tulisan di panduan harus benar-benar ada di layar
const screens = Object.values(import.meta.glob<string>(['../../../app/**/*.vue', '!../../../app/pages/guide.vue'], { query: '?raw', import: 'default', eager: true })).join('\n')

describe('guide', () => {
  it('shows every section to visitors who are not signed in', async () => {
    const wrapper = await mountSuspended(GuidePage)
    expect(wrapper.findAll('h2').map(h => h.text())).toEqual(GUIDE_SECTIONS.map(s => s.title))
    for (const { id } of GUIDE_SECTIONS) expect(wrapper.find(`a[href$="#${id}"]`).exists()).toBe(true)
    expect(wrapper.text()).not.toContain('**')
    expect(wrapper.text()).toContain('Masuk')
  })

  it('only names buttons, menus and fields that exist', () => {
    const names = [...JSON.stringify(GUIDE_SECTIONS).matchAll(/\*\*(.+?)\*\*/g)].map(match => match[1]!)
    expect(names.length).toBeGreaterThan(40)
    expect(names.filter(name => !screens.includes(name))).toEqual([])
  })

  it('has a light and a dark version of every image', () => {
    const images = GUIDE_SECTIONS.flatMap(s => s.topics).flatMap(t => t.image ? [t.image.name] : [])
    expect(images.length).toBeGreaterThan(5)
    const files = images.flatMap(name => [`${name}-light.webp`, `${name}-dark.webp`])
    expect(files.filter(file => !existsSync(`public/images/guide/${file}`))).toEqual([])
  })
})

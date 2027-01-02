import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { registerEndpoint } from '@nuxt/test-utils/runtime'
import AiSuggestionsModal from '~/components/dashboard/AiSuggestionsModal.vue'
import { mountInApp } from '../../helpers/app'
import { makeTimetable } from '../../helpers/timetable'

const item = { kind: 'task', title: 'Laporan', description: '<b>Bab 1</b>', reason: 'Disebut dosen', quote: 'kumpulkan laporan', isQuoteFound: true, date: '2026-11-24', timeStart: '10:00', timeEnd: null, place: null }
const button = (label: string) => [...document.querySelectorAll('button')].find(b => b.textContent?.trim().startsWith(label))!
const submit = () => document.querySelector('#ai-suggestions-form')!.dispatchEvent(new Event('submit', { cancelable: true }))

let items: object[] = []
let posted: Array<{ title: string }> = []
let failOnce = ''
registerEndpoint('/api/ai/suggestions', { method: 'POST', handler: () => ({ summary: 'Ringkasan dosen', items }) })
registerEndpoint('/api/events', { method: 'POST', handler: async (event) => {
  const body = await (event as unknown as { web: { request: Request } }).web.request.json()
  posted.push(body)
  if (body.title !== failOnce) return body
  failOnce = ''
  throw new Error('putus')
} })

describe('AiSuggestionsModal', () => {
  let wrapper: VueWrapper
  let unmount: () => void

  async function open(suggestions: object[]) {
    items = suggestions
    const timetable = makeTimetable()
    const mounted = await mountInApp(AiSuggestionsModal, { open: true, subjectId: 1, transcript: 'teks', timetable })
    wrapper = mounted.wrapper
    unmount = mounted.unmount
    await expect.poll(() => document.querySelectorAll('fieldset').length).toBe(suggestions.length)
  }
  const closed = () => wrapper.emitted('update:open')?.at(-1)?.[0] === false

  beforeEach(() => {
    posted = []
    failOnce = ''
  })
  afterEach(() => unmount())

  it('explains each suggestion and saves them all', async () => {
    await open([item, { ...item, title: 'Bawa laptop', kind: 'info' }])
    expect(document.body.textContent).toContain('Ringkasan dosen')
    expect(document.body.textContent).toContain('kumpulkan laporan')
    submit()
    await expect.poll(closed).toBe(true)
    expect(posted).toMatchObject([
      { title: 'Laporan', kind: 'task', subjectId: 1, endDate: '2026-11-24T03:00:00.000Z', description: expect.stringContaining('&lt;b&gt;Bab 1'), notify: true },
      { title: 'Bawa laptop', kind: 'info' }
    ])
  })

  it('does not save an event without a date until it is removed', async () => {
    await open([item, { ...item, kind: 'event', title: 'UTS', date: null }])
    expect(button('Simpan semua').disabled).toBe(true)
    document.querySelector<HTMLButtonElement>('[aria-label="Hapus saran 2"]')!.click()
    await expect.poll(() => button('Simpan').disabled).toBe(false)
  })

  it('does not save the same suggestion twice after a failure', async () => {
    await open([item, { ...item, title: 'Kedua' }])
    failOnce = 'Kedua'
    submit()
    await expect.poll(() => document.querySelectorAll('fieldset').length).toBe(1)
    await expect.poll(() => button('Simpan').disabled).toBe(false)
    expect(closed()).toBe(false)
    submit()
    await expect.poll(closed).toBe(true)
    expect(posted.map(body => body.title)).toEqual(['Laporan', 'Kedua', 'Kedua'])
  })
})

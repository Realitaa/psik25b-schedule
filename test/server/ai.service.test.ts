import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Client } from '@libsql/client'
import { aiService, parseSuggestions } from '../../server/services/ai.service'
import { aiSettingsService as settings } from '../../server/services/ai-settings.service'
import { openSecret, sealSecret } from '../../server/utils/secret-box'
import { aiSettingsSchema } from '../../shared/utils/ai'
import { useTestDatabase } from '../helpers/database'

const KEY = 'sk-rahasia'
const config = { baseUrl: 'https://ai.test/v1', model: 'uji', apiKey: KEY }
const now = new Date('2026-11-17T09:00:00+07:00') // Selasa
const item = { kind: 'task', title: 'Laporan', description: 'Dikumpulkan di kelas', reason: 'Disebut dosen', quote: 'kumpulkan laporan', date: '2026-11-24', timeStart: null, timeEnd: null, place: null }
const answer = (content: string, finish_reason = 'stop') => new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason }] }))

let client: Client
const fetchMock = vi.fn<(url: string, init: { body: string, headers: Record<string, string> }) => Promise<Response>>()
const sentBody = (call = 0) => JSON.parse(fetchMock.mock.calls[call]![1].body)

beforeEach(async () => {
  client = await useTestDatabase()
  await client.executeMultiple(`
    INSERT INTO semesters (id, number, is_active) VALUES (1, 3, 1);
    INSERT INTO subjects (id, semester_id, name) VALUES (1, 1, 'Basis Data'), (2, 1, 'Statistika');
    INSERT INTO blocks (id, semester_id, name, start_date, end_date) VALUES (1, 1, 'Blok 2', '2026-11-02', '2026-12-25');
    INSERT INTO subject_periods (id, subject_id, block_id) VALUES (1, 1, 1);
    INSERT INTO schedules (id, subject_id, period_id, day, time_start, time_end, room) VALUES (1, 1, 1, 'Kamis', '08:00', '10:30', '2.1');
    INSERT INTO events (subject_id, kind, title, end_date) VALUES
      (1, 'task', 'Rancangan ERD', '2026-11-20T16:59:00.000Z'),
      (1, 'task', 'Tugas lama', '2026-11-01T16:59:00.000Z'),
      (2, 'task', 'Regresi', '2026-11-20T16:59:00.000Z');
  `)
  vi.stubEnv('NUXT_APP_SECRET', 'rahasia-untuk-pengujian-saja-1234567890')
  vi.stubGlobal('fetch', fetchMock.mockReset())
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  client.close()
})

describe('secret box', () => {
  it('opens only with the same app secret', async () => {
    const sealed = await sealSecret(KEY)
    expect(sealed).not.toContain(KEY)
    expect(await sealSecret(KEY)).not.toBe(sealed)
    expect(await openSecret(sealed)).toBe(KEY)
    expect(await openSecret('rusak')).toBeNull()
    vi.stubEnv('NUXT_APP_SECRET', 'rahasia-yang-sudah-diganti-0987654321')
    expect(await openSecret(sealed)).toBeNull()
  })
})

describe('AI settings', () => {
  it('stores the key encrypted and never returns it', async () => {
    expect(await settings.getSettings()).toBeNull()
    await settings.saveSettings(config)
    expect(await settings.getSettings()).toEqual({ baseUrl: config.baseUrl, model: 'uji', hasKey: true })
    expect(JSON.stringify((await client.execute('SELECT * FROM ai_settings')).rows)).not.toContain(KEY)
    expect(await settings.getConfig()).toEqual(config)
  })

  it('keeps the saved key for the same address only', async () => {
    await expect(settings.saveSettings({ baseUrl: config.baseUrl, model: 'uji' })).rejects.toThrow('Kunci API wajib diisi')
    await settings.saveSettings(config)
    await settings.saveSettings({ baseUrl: config.baseUrl, model: 'lain', apiKey: '' })
    expect(await settings.getConfig()).toEqual({ ...config, model: 'lain' })
    const moved = { baseUrl: 'https://jahat.test/v1', model: 'uji' }
    await expect(settings.saveSettings(moved)).rejects.toThrow('Isi ulang kunci API')
    await expect(settings.testSettings(moved)).rejects.toThrow('Isi ulang kunci API')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('asks for the key again after the app secret changes', async () => {
    await settings.saveSettings(config)
    vi.stubEnv('NUXT_APP_SECRET', 'rahasia-yang-sudah-diganti-0987654321')
    expect((await settings.getSettings())?.hasKey).toBe(false)
    expect(await settings.getConfig()).toBeNull()
  })

  it('accepts https, or http on this computer', () => {
    const read = (baseUrl: string) => aiSettingsSchema.safeParse({ baseUrl, model: 'uji' }).data?.baseUrl
    expect(read('https://ai.test/v1/')).toBe('https://ai.test/v1')
    expect(read('https://ai.test/v1/chat/completions')).toBe('https://ai.test/v1')
    expect(read('http://localhost:20128/v1')).toBe('http://localhost:20128/v1')
    expect(read('http://ai.test/v1')).toBeUndefined()
    expect(read('http://localhost.ai.test/v1')).toBeUndefined()
    expect(read('ftp://ai.test')).toBeUndefined()
  })
})

describe('AI suggestions', () => {
  beforeEach(() => settings.saveSettings(config))
  const suggest = (transcript = 'Jangan lupa, kumpulkan laporan minggu depan.') => aiService.suggestEvents(1, transcript, now)

  it('sends the schedule and current entries of this subject', async () => {
    fetchMock.mockResolvedValue(answer(JSON.stringify({ summary: 'Satu tugas', items: [item] })))
    expect(await suggest()).toEqual({ summary: 'Satu tugas', items: [{ ...item, isQuoteFound: true }] })

    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://ai.test/v1/chat/completions')
    expect(init.headers.Authorization).toBe(`Bearer ${KEY}`)
    const { model, messages, response_format } = sentBody()
    expect(model).toBe('uji')
    expect(response_format).toEqual({ type: 'json_object' })
    const prompt: string = messages[1].content
    expect(prompt).toContain('Sekarang: Selasa 2026-11-17, 09:00 WIB')
    expect(prompt).toContain('- Kamis 2026-11-19, 08:00-10:30')
    expect(prompt).toContain('Tugas: Rancangan ERD')
    expect(prompt).not.toContain('Tugas lama')
    expect(prompt).not.toContain('Regresi')
    expect(prompt).toContain('kumpulkan laporan minggu depan')
  })

  it('tries again without response_format when the provider refuses it', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 400 })).mockResolvedValueOnce(answer('{"summary":"","items":[]}'))
    expect((await suggest()).items).toEqual([])
    expect(sentBody(1)).not.toHaveProperty('response_format')
  })

  it.each([
    [401, 'Kunci API ditolak'], [404, 'tidak ditemukan'], [429, 'Batas pemakaian'], [500, 'sedang bermasalah (500)']
  ])('explains status %i without leaking the key or transcript', async (status, message) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockResolvedValue(new Response(`${KEY} laporan`, { status }))
    await expect(suggest()).rejects.toMatchObject({ statusCode: 502, message: expect.stringContaining(message) })
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/rahasia|laporan/)
  })

  it('explains timeouts, truncated answers, and other formats', async () => {
    fetchMock.mockRejectedValueOnce(new DOMException('', 'TimeoutError'))
    await expect(suggest()).rejects.toThrow('terlalu lama')
    fetchMock.mockResolvedValueOnce(answer('{"items":[', 'length'))
    await expect(suggest()).rejects.toThrow('terpotong')
    fetchMock.mockResolvedValueOnce(new Response('<html>'))
    await expect(suggest()).rejects.toThrow('format OpenAI')
  })

  it('needs settings first', async () => {
    await settings.deleteSettings()
    await expect(suggest()).rejects.toThrow('belum disetel')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('parseSuggestions', () => {
  it('reads JSON inside code fences and after reasoning', () => {
    const json = JSON.stringify({ summary: 'a', items: [item] })
    expect(parseSuggestions(`<think>{"x":1}</think>Ini hasilnya:\n\`\`\`json\n${json}\n\`\`\``, '').items).toHaveLength(1)
  })

  it('empties wrong fields, and skips items without a title or a known kind', () => {
    const { items } = parseSuggestions(JSON.stringify({ items: [
      { ...item, date: '2026-02-31', timeStart: '25:00', place: '', quote: 'tidak pernah diucapkan' },
      { ...item, title: '' }, { ...item, kind: 'lain' }, 'bukan objek'
    ] }), 'Kumpulkan laporan')
    expect(items).toEqual([expect.objectContaining({ date: null, timeStart: null, place: null, isQuoteFound: false })])
  })

  it('compares quotes without punctuation, and keeps at most 20 items', () => {
    const result = parseSuggestions(JSON.stringify({ summary: '', items: Array(25).fill(item) }), 'Tolong, KUMPULKAN\nlaporan!')
    expect(result.items).toHaveLength(20)
    expect(result.items[0]!.isQuoteFound).toBe(true)
  })

  it('refuses an answer that is not JSON', () => {
    expect(() => parseSuggestions('Maaf, saya tidak bisa', '')).toThrow('tidak bisa dibaca')
  })
})

import { generateKeyPairSync } from 'node:crypto'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Client } from '@libsql/client'
import type { EventSelect, PushTopic, ScheduleChangeSelect } from '../../shared/types'
import { pushService as service } from '../../server/services/push.service'
import { useTestDatabase } from '../helpers/database'
import { makeEvent } from '../helpers/timetable'

interface Sent { fid: string, data: { title: string, body: string, url: string }, ttl: number }

// Selasa 17 Nov 2026
const at = (time: string, date = '2026-11-17') => new Date(`${date}T${time}:00+07:00`)
const fid = (n: number) => `device${String(n).padStart(16, '0')}`
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

describe('PushService', () => {
  let client: Client
  let sent: Sent[]
  let reply: (fid: string) => Response
  let account: string

  beforeAll(() => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } })
    account = JSON.stringify({ project_id: 'uji', client_email: 'uji@uji.test', private_key: privateKey })
  })

  beforeEach(async () => {
    client = await useTestDatabase()
    await client.executeMultiple(`
      INSERT INTO academic_years (id, year_start, year_end, semester, is_current_active_year) VALUES (1, 2026, 2027, 'ganjil', 1);
      INSERT INTO subjects (id, academic_year_id, name) VALUES (1, 1, 'Basis Data');
      INSERT INTO blocks (id, academic_year_id, name, start_date, end_date) VALUES (1, 1, 'Blok 2', '2026-11-02', '2026-12-25');
      INSERT INTO subject_periods (id, subject_id, block_id) VALUES (1, 1, 1);
      INSERT INTO schedules (id, subject_id, period_id, day, time_start, time_end, room) VALUES (1, 1, 1, 'Selasa', '08:00', '10:30', '2.1');
    `)
    sent = []
    reply = () => json({ name: 'ok' })
    vi.stubEnv('NUXT_FCM_SERVICE_ACCOUNT', account)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: { body: string }) => {
      if (url.includes('oauth2')) return json({ access_token: 'token', expires_in: 3600 })
      const { message } = JSON.parse(init.body)
      const response = reply(message.fid)
      if (response.ok) sent.push({ fid: message.fid, data: message.data, ttl: Number(message.webpush.headers.TTL) })
      return response
    }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    client.close()
  })

  const register = (n: number, topics: PushTopic[]) => service.saveDevice({ fid: fid(n), topics })
  const count = async (table: string) => Number((await client.execute(`SELECT count(*) AS n FROM ${table}`)).rows[0]!.n)
  const task = (overrides: Partial<EventSelect> = {}) => makeEvent({ kind: 'task', title: 'Laporan', eventDate: null, endDate: at('23:59', '2026-11-18').toISOString(), subject: { id: 1, name: 'Basis Data' }, ...overrides })
  const change = (overrides: Partial<ScheduleChangeSelect> = {}): ScheduleChangeSelect => ({
    id: 5, subjectId: 1, scheduleId: 1, kind: 'moved', originalDate: '2026-11-17', newDate: '2026-11-19', timeStart: '13:00', timeEnd: '15:30', isOnline: false, building: null, floor: null, room: 'Lab 2', ...overrides
  })
  const saveChange = ({ id, kind, originalDate, newDate, timeStart, timeEnd, room }: ScheduleChangeSelect) => client.execute({
    sql: 'INSERT INTO schedule_changes (id, subject_id, schedule_id, kind, original_date, new_date, time_start, time_end, room) VALUES (?, 1, 1, ?, ?, ?, ?, ?, ?)',
    args: [id, kind, originalDate, newDate, timeStart, timeEnd, room]
  })

  it('sends only to devices that chose the topic, and follows opt-out', async () => {
    await register(1, ['task'])
    await register(2, ['schedule'])
    await register(3, ['task', 'schedule'])
    await service.announceEvent(task(), 'created', at('07:00'))
    expect(sent.map(s => s.fid).sort()).toEqual([fid(1), fid(3)])
    expect(sent[0]!.data).toMatchObject({ title: 'Tugas baru: Laporan', url: '/#tasks' })
    expect(sent[0]!.data.body).toContain('Basis Data. Kumpul sebelum')
    expect(await count('push_deliveries')).toBe(0)

    await register(1, []) // mengubah pilihan, bukan menambah perangkat
    await service.deleteDevice(fid(3))
    expect(await count('push_devices')).toBe(2)
    sent = []
    await service.announceEvent(task(), 'updated', at('07:01'))
    expect(sent).toEqual([])
  })

  it('stays silent without a service account, and for things already over', async () => {
    await register(1, ['task', 'schedule'])
    await service.announceEvent(task({ endDate: at('06:00').toISOString() }), 'created', at('07:00'))
    await service.announceChange(change(), at('16:00', '2026-11-19'))
    vi.stubEnv('NUXT_FCM_SERVICE_ACCOUNT', '')
    await service.announceEvent(task(), 'created', at('07:00'))
    expect(await count('push_messages')).toBe(0)
  })

  it('describes moved, cancelled, extra and online meetings', async () => {
    await register(1, ['schedule'])
    const describe = async (overrides: Partial<ScheduleChangeSelect>) => {
      sent = []
      await service.announceChange(change(overrides), at('06:00'))
      return `${sent[0]!.data.title} | ${sent[0]!.data.body}`
    }
    expect(await describe({ id: 1 })).toBe('Basis Data pindah jadwal | Dari Selasa, 17 Nov 08.00 ke Kamis, 19 Nov 13.00 di Lab 2.')
    expect(await describe({ id: 2, kind: 'cancelled', newDate: null, timeStart: null, timeEnd: null })).toBe('Basis Data ditiadakan | Tidak ada kuliah Selasa, 17 Nov 08.00.')
    expect(await describe({ id: 3, kind: 'extra', scheduleId: null, originalDate: null })).toBe('Basis Data ada kuliah tambahan | Kamis, 19 Nov 13.00 di Lab 2, hanya sekali.')
    expect(await describe({ id: 4, newDate: '2026-11-17', timeStart: '08:00', timeEnd: '10:30', isOnline: true })).toBe('Basis Data jadi daring | Selasa, 17 Nov 08.00 daring.')
  })

  it('announces an undo only when the change was announced', async () => {
    await register(1, ['schedule'])
    await saveChange(change())
    expect(await service.prepareUndo(5, at('06:00'))).toBeNull()
    await service.announceChange(change(), at('06:00'))
    expect(await service.prepareUndo(5, at('06:05'))).toMatchObject({ title: 'Basis Data kembali ke jadwal biasa', body: 'Selasa, 17 Nov 08.00 di Ruang 2.1.' })
  })

  it('sends at most 40 per round and never sends the same row twice', async () => {
    for (let n = 1; n <= 45; n++) await register(n, ['task'])
    await service.announceEvent(task(), 'created', at('07:00'))
    expect(sent).toHaveLength(40)
    await Promise.all([service.deliver(at('07:01')), service.deliver(at('07:01'))])
    expect(new Set(sent.map(s => s.fid)).size).toBe(45)
    expect(sent).toHaveLength(45)
  })

  it('removes unregistered devices, drops rejected messages, and retries outages up to 5 times', async () => {
    for (const n of [1, 2, 3]) await register(n, ['task'])
    const attempts: string[] = []
    reply = (id) => {
      attempts.push(id)
      if (id === fid(1)) return json({ error: { details: [{ errorCode: 'UNREGISTERED' }] } }, 404)
      if (id === fid(2)) return json({ error: { details: [{ errorCode: 'INVALID_ARGUMENT' }] } }, 400)
      return json({}, 503)
    }
    await service.announceEvent(task(), 'created', at('07:00'))
    expect(await count('push_devices')).toBe(2)
    expect(await count('push_deliveries')).toBe(1)

    await service.deliver(at('07:01')) // masih dalam jeda
    expect(attempts).toHaveLength(3)
    for (const time of ['07:10', '07:30', '08:00', '09:00', '10:00']) await service.deliver(at(time))
    expect(attempts.filter(id => id === fid(3))).toHaveLength(5)
    expect(await count('push_deliveries')).toBe(0)
  })

  it('does not deliver what has expired', async () => {
    await register(1, ['class'])
    reply = () => json({}, 503)
    await service.queueReminders(at('07:55'))
    await service.deliver(at('07:55'))
    reply = () => json({})
    await service.deliver(at('08:10'))
    expect(sent).toEqual([])
    await service.cleanUp(at('08:10'))
    expect(await count('push_deliveries')).toBe(0)
  })

  describe('class reminders', () => {
    beforeEach(() => register(1, ['class']))
    const remind = async (time: string, date?: string) => {
      sent = []
      await service.queueReminders(at(time, date))
      await service.deliver(at(time, date))
      return sent.map(s => `${s.data.title} | ${s.data.body}`)
    }

    it('reminds once, within 30 minutes before the start', async () => {
      expect(await remind('07:25')).toEqual([])
      expect(await remind('07:30')).toEqual(['Basis Data mulai 08.00 | Ruang 2.1.'])
      expect(sent[0]!.ttl).toBe(30 * 60)
      expect(await remind('07:35')).toEqual([])
      expect(await remind('08:00')).toEqual([])
    })

    it('follows moved and cancelled meetings', async () => {
      await saveChange(change())
      expect(await remind('07:40')).toEqual([])
      expect(await remind('12:40', '2026-11-19')).toEqual(['Basis Data mulai 13.00 | Lab 2. Dari Selasa 08.00.'])
      await saveChange(change({ id: 6, kind: 'cancelled', originalDate: '2026-11-24', newDate: null, timeStart: null, timeEnd: null, room: null }))
      expect(await remind('07:40', '2026-11-24')).toEqual([])
    })

    it('skips regular meetings on holidays, but not replacements placed there', async () => {
      await client.execute('INSERT INTO holidays (date, name) VALUES (\'2026-11-17\', \'Libur\'), (\'2026-11-26\', \'Libur\')')
      expect(await remind('07:40')).toEqual([])
      await saveChange(change({ originalDate: '2026-11-24', newDate: '2026-11-26' }))
      expect(await remind('12:40', '2026-11-26')).toHaveLength(1)
    })
  })

  it('reminds the evening before a deadline, by WIB date', async () => {
    await register(1, ['deadline'])
    const add = (id: number, kind: string, title: string, endDate: string | null, eventDate: string | null) => client.execute({
      sql: 'INSERT INTO events (id, subject_id, kind, title, end_date, event_date) VALUES (?, 1, ?, ?, ?, ?)', args: [id, kind, title, endDate, eventDate]
    })
    await add(1, 'task', 'Dini hari', at('00:30', '2026-11-18').toISOString(), null) // masih tanggal 17 di UTC
    await add(2, 'task', 'Lusa', at('00:30', '2026-11-19').toISOString(), null)
    await add(3, 'event', 'UTS', null, '2026-11-18')
    await add(4, 'info', 'Pengumuman', at('12:00', '2026-11-18').toISOString(), null)

    for (const time of ['16:55', '21:00']) await service.queueReminders(at(time))
    expect(await count('push_messages')).toBe(0)
    for (const time of ['17:00', '17:05']) {
      await service.queueReminders(at(time))
      await service.deliver(at(time))
    }
    expect(sent.map(s => s.data.title).sort()).toEqual(['Besok: Dini hari', 'Besok: UTS'])
  })
})

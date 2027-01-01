import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Client } from '@libsql/client'
import type { HolidayDifference } from '../../shared/types'
import { holidayService as service } from '../../server/services/holiday.service'
import { useTestDatabase } from '../helpers/database'

const nyepi = { date: '2027-03-08', name: 'Hari Suci Nyepi', type: 'holiday' }
const cuti = { date: '2027-03-09', name: 'Hari Raya Idul Fitri', type: 'leave' }
const view = (list: HolidayDifference[]) => list.map(d => `${d.date} ${d.kind}`)

describe('HolidayService', () => {
  const source = vi.fn()
  let client: Client

  beforeEach(async () => {
    client = await useTestDatabase()
    await client.execute('INSERT INTO users (id, username, password, name) VALUES (1, \'ani\', \'x\', \'Ani\'), (2, \'budi\', \'x\', NULL)')
    source.mockReset().mockResolvedValue({ data: [nyepi, cuti] })
    vi.stubGlobal('$fetch', source)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    client.close()
  })

  it('previews without saving, then applies only the chosen dates', async () => {
    expect(view(await service.previewSync(2027, 1))).toEqual(['2027-03-08 added', '2027-03-09 added'])
    expect((await service.getOverview()).holidays).toEqual([])
    expect((await service.getOverview()).lastSync).toBeNull()

    expect(await service.applySync(2027, ['2027-03-08', '2030-01-01'], 1)).toBe(1)
    const { holidays, lastSync } = await service.getOverview()
    expect(holidays.map(h => [h.date, h.by])).toEqual([['2027-03-08', 'tanggalmerah.upset.dev']])
    expect(lastSync).toMatchObject({ year: 2027, changes: 1, by: 'Ani' })
  })

  it('shows who added or changed a holiday, and keeps it until a sync is accepted', async () => {
    await service.applySync(2027, ['2027-03-08', '2027-03-09'], 1)
    const [first] = (await service.getOverview()).holidays
    await service.updateHoliday(first!.id, { date: '2027-03-08', name: 'Nyepi', type: 'holiday' }, 2)
    await service.createHoliday({ date: '2027-08-20', name: 'Dies natalis', type: 'holiday' }, 1)
    expect((await service.getOverview()).holidays.map(h => [h.name, h.by, h.source])).toEqual([
      ['Nyepi', 'budi', null],
      ['Hari Raya Idul Fitri', 'tanggalmerah.upset.dev', 'tanggalmerah.upset.dev'],
      ['Dies natalis', 'Ani', null]
    ])

    // Tambahan pengurus tidak pernah ditawarkan untuk dihapus
    expect(view(await service.previewSync(2027, 1))).toEqual(['2027-03-08 changed'])
    await service.applySync(2027, ['2027-03-08'], 1)
    expect((await service.getOverview()).holidays[0]).toMatchObject({ name: 'Hari Suci Nyepi', by: 'tanggalmerah.upset.dev' })
  })

  it('offers to remove what the source dropped, but ignores other years', async () => {
    await service.applySync(2027, ['2027-03-08', '2027-03-09'], 1)
    source.mockResolvedValue({ data: [nyepi] })
    expect(view(await service.previewSync(2027, 1))).toEqual(['2027-03-09 removed'])
    await service.applySync(2027, ['2027-03-09'], 1)
    expect((await service.getHolidays()).map(h => h.date)).toEqual(['2027-03-08'])

    source.mockResolvedValue({ data: [{ ...nyepi, date: '2028-03-26' }] })
    expect(view(await service.previewSync(2028, 1))).toEqual(['2028-03-26 added'])
  })

  it('records a check that finds no differences', async () => {
    await service.applySync(2027, ['2027-03-08', '2027-03-09'], 1)
    expect(await service.previewSync(2027, 2)).toEqual([])
    expect((await service.getOverview()).lastSync).toMatchObject({ changes: 0, by: 'budi' })
  })

  it('joins two holidays on the same date', async () => {
    source.mockResolvedValue({ data: [{ ...nyepi, name: 'A', type: 'leave' }, { ...nyepi, name: 'B' }] })
    expect((await service.previewSync(2027, 1))[0]?.incoming).toEqual({ date: '2027-03-08', name: 'A dan B', type: 'holiday' })
  })

  it.each([
    ['is down', () => Promise.reject(new Error('503')), 'belum bisa dihubungi'],
    ['changes its format', () => Promise.resolve({ holidays: [] }), 'belum bisa dihubungi'],
    ['has no data yet', () => Promise.resolve({ data: [] }), 'belum punya data 2027']
  ])('changes nothing when the source %s', async (_, respond, message) => {
    await service.applySync(2027, ['2027-03-08'], 1)
    source.mockImplementation(respond)
    await expect(service.previewSync(2027, 1)).rejects.toThrow(message)
    await expect(service.applySync(2027, ['2027-03-08'], 1)).rejects.toThrow(message)
    expect(await service.getHolidays()).toHaveLength(1)
  })

  it('allows one holiday per date', async () => {
    await service.createHoliday({ date: '2027-08-20', name: 'Dies natalis', type: 'holiday' }, 1)
    await expect(service.createHoliday({ date: '2027-08-20', name: 'Lain', type: 'holiday' }, 1)).rejects.toThrow('20 Agu sudah terisi Dies natalis')
    await expect(service.updateHoliday(99, { date: '2027-08-21', name: 'X', type: 'holiday' }, 1)).rejects.toThrow('tidak ditemukan')
  })
})

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { Client } from '@libsql/client'
import { countData, resetData } from '../../server/seed/reset'
import { seedSampleData } from '../../server/seed/sample-data'
import { academicYearService } from '../../server/services/academic-year.service'
import { eventPresetService } from '../../server/services/event-preset.service'
import { eventService } from '../../server/services/event.service'
import { holidayService } from '../../server/services/holiday.service'
import { timetableService } from '../../server/services/timetable.service'
import { isEventPast } from '../../shared/utils/event'
import { formatYMDDate } from '../../shared/utils/date'
import { addDays, buildWeek, getMonday, getSemesterWeeks, getSlotLabel, getUpcomingSlots, isInRange } from '../../shared/utils/week'
import { useTestDatabase } from '../helpers/database'

describe('local seeder', () => {
  let client: Client
  const fetchMock = vi.fn()

  beforeEach(async () => {
    client = await useTestDatabase()
    await client.execute('INSERT INTO users (id, username, password) VALUES (1, \'ani\', \'x\')')
    fetchMock.mockReset().mockImplementation(async (url: string) => {
      const year = new URL(url).searchParams.get('year')
      return { data: [{ date: `${year}-08-17`, name: 'Hari Kemerdekaan', type: 'holiday' }] }
    })
    vi.stubGlobal('$fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    client.close()
  })

  // Hari kerja, akhir pekan, pergantian tahun, semester genap, tahun kabisat, dan jauh di masa depan
  it.each(['2027-01-01', '2027-01-02', '2027-01-03', '2027-03-15', '2028-02-29', '2029-08-02', '2031-12-30', '2035-06-20'])(
    'shows every schedule state around %s',
    async (ymd) => {
      const [y, m, d] = ymd.split('-').map(Number)
      const today = new Date(y!, m! - 1, d!, 7, 0)
      expect((await seedSampleData(today, 1)).warnings).toEqual([])

      const year = (await academicYearService.getActiveAcademicYear())!
      const timetable = await timetableService.getTimetable(year.id)
      const events = await eventService.getEvents(year.id)
      const current = getMonday(today.getDay() % 6 === 0 ? addDays(today, 2) : today)
      const week = (offset: number) => buildWeek(timetable, addDays(current, offset * 7), events)
      const states = (offset: number) => new Set(week(offset).map(s => s.state))

      // Hari ini berada di dalam semester dan selalu ada kuliah berikutnya
      const weeks = getSemesterWeeks(timetable)
      expect(weeks.find(w => w.monday === formatYMDDate(current))?.block?.name).toBe('Blok 2')
      expect(getUpcomingSlots(timetable, today, events).length).toBeGreaterThan(5)

      expect([...states(0)]).toEqual(expect.arrayContaining(['normal', 'away', 'moved']))
      expect([...states(1)]).toEqual(expect.arrayContaining(['normal', 'skipped', 'moved', 'event']))
      expect([...states(2)]).toEqual(expect.arrayContaining(['away', 'extra']))
      expect(week(0).map(getSlotLabel)).toContain('Lanjutan Blok 1')
      expect(week(1).map(s => s.name)).toContain('UTS Basis Data')

      // Pindah permanen: Senin sampai minggu depan, Jumat sesudahnya
      const statistics = (offset: number) => week(offset).filter(s => s.name === 'Statistika').map(s => s.dayIndex)
      expect([statistics(1), statistics(2), statistics(3)]).toEqual([[0], [4], [4]])

      // Setiap perubahan menunjuk pertemuan yang benar-benar ada
      const shown = weeks.flatMap((_, i) => buildWeek(timetable, addDays(current, (i - 10) * 7)))
      expect(new Set(shown.flatMap(s => s.change?.id ?? [])).size).toBe(timetable.changes.length)

      expect(events.some(e => isEventPast(e, today))).toBe(true)
      expect(events.filter(e => e.kind === 'task' && !isEventPast(e, today))).toHaveLength(3)

      const range = { start: weeks[0]!.monday.slice(0, 4), end: weeks.at(-1)!.monday.slice(0, 4) }
      const holidays = await holidayService.getHolidays()
      expect(holidays.length).toBeGreaterThan(0)
      expect(holidays.every(h => isInRange(h.date.slice(0, 4), range))).toBe(true)
    }
  )

  it('still seeds the rest when the holiday source is down', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    const { warnings } = await seedSampleData(new Date(2027, 4, 10), null)
    expect(warnings[0]).toContain('Hari libur 2027 belum terisi')
    expect((await countData()).find(t => t.label === 'mata kuliah')?.rows).toBe(7)
  })

  it('can be reset and seeded again, keeping admin accounts', async () => {
    const today = new Date(2027, 4, 10)
    await seedSampleData(today, 1)
    await resetData()
    expect((await countData()).filter(t => t.rows > 0)).toEqual([])
    expect((await client.execute('SELECT username FROM users')).rows).toHaveLength(1)
    expect((await eventPresetService.getPresets()).map(p => p.name)).toEqual(['Informasi', 'Tugas', 'Ujian'])
    await expect(seedSampleData(today, 1)).resolves.toBeDefined()
  })
})

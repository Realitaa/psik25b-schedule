import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import type { H3Event } from 'h3'
import type { PublicScheduleBundle } from '#shared/types'
import { makeEvent, makeTimetable } from '../helpers/timetable'

describe('Public Schedule Bundle Endpoint (/api/public/schedule-bundle)', () => {
  beforeAll(() => {
    vi.stubGlobal('defineEventHandler', (fn: (event: H3Event) => Promise<unknown>) => fn)
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  it('should return consolidated bundle with activeSemester, lecturers, and schedules', async () => {
    const { semesterService } = await import('../../server/services/semester.service')
    const { lecturerService } = await import('../../server/services/lecturer.service')
    const { timetableService } = await import('../../server/services/timetable.service')
    const { holidayService } = await import('../../server/services/holiday.service')
    const { eventService } = await import('../../server/services/event.service')
    const { default: handler } = await import('../../server/api/public/schedule-bundle.get')

    vi.spyOn(semesterService, 'getActiveSemester').mockResolvedValue({ id: 1, number: 3, isActive: true, createdAt: '2026-01-01' })

    vi.spyOn(lecturerService, 'getLecturers').mockResolvedValue([
      {
        id: 1,
        name: 'Dr. Budi',
        shortname: 'DB',
        nip: null,
        phone: null,
        simpegUrl: null,
        createdAt: null
      }
    ])

    const timetableSpy = vi.spyOn(timetableService, 'getTimetable').mockResolvedValue(makeTimetable())
    vi.spyOn(holidayService, 'getHolidays').mockResolvedValue([{ date: '2027-01-01', name: 'Tahun Baru', type: 'holiday' }])
    vi.spyOn(eventService, 'getEvents').mockResolvedValue([makeEvent({})])

    const mockEvent = {} as H3Event
    const result = await (handler as unknown as (event: H3Event) => Promise<PublicScheduleBundle>)(mockEvent)

    expect(result.activeSemester?.number).toBe(3)
    expect(result.lecturers.length).toBe(1)
    expect(timetableSpy).toHaveBeenCalledWith(1)
    expect(result.timetable.classTimes.length).toBe(1)
    expect(result.events.length).toBe(1)
    expect(result.holidays.length).toBe(1)
    expect(result.version).toBeDefined()
    expect(result.cachedAt).toBeDefined()
  })
})

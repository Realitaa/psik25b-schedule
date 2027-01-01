import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { semesterService } from '../../server/services/semester.service'
import { timetableService } from '../../server/services/timetable.service'
import { ConflictException, NotFoundException } from '../../server/utils/exceptions'
import { useTestDatabase } from '../helpers/database'

describe('SemesterService', () => {
  beforeEach(async () => {
    await useTestDatabase()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('creates a semester with two blocks and leaves the active one alone', async () => {
    const third = await semesterService.createSemester({ number: 3, isActive: true })
    const fourth = await semesterService.createSemester({ number: 4 })

    expect((await timetableService.getTimetable(fourth.id)).blocks.map(b => b.name)).toEqual(['Blok 1', 'Blok 2'])
    expect((await semesterService.getActiveSemester())?.id).toBe(third.id)
  })

  it('keeps only one semester active', async () => {
    await semesterService.createSemester({ number: 3, isActive: true })
    const fourth = await semesterService.createSemester({ number: 4, isActive: true })
    expect((await semesterService.getSemesters()).filter(s => s.isActive).map(s => s.id)).toEqual([fourth.id])

    await semesterService.setActiveSemester(null)
    expect(await semesterService.getActiveSemester()).toBeUndefined()
  })

  it('lists the latest semester first', async () => {
    for (const number of [2, 4, 3]) await semesterService.createSemester({ number })
    expect((await semesterService.getSemesters()).map(s => s.number)).toEqual([4, 3, 2])
  })

  it('refuses a number that already exists', async () => {
    await semesterService.createSemester({ number: 3 })
    await expect(semesterService.createSemester({ number: 3 })).rejects.toThrow(ConflictException)
  })

  it('refuses to activate a semester that does not exist', async () => {
    await expect(semesterService.setActiveSemester(999)).rejects.toThrow(NotFoundException)
  })
})

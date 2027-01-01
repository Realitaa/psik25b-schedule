import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { semesterService } from '../../server/services/semester.service'
import { timetableService } from '../../server/services/timetable.service'
import { seedSampleData } from '../../server/seed/sample-data'
import { countData } from '../../server/seed/reset'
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

  it('changes the number, but not to one that is taken', async () => {
    const third = await semesterService.createSemester({ number: 3, isActive: true })
    await semesterService.createSemester({ number: 4 })

    await expect(semesterService.renumberSemester(third.id, 4)).rejects.toThrow(ConflictException)
    await semesterService.renumberSemester(third.id, 3)
    await semesterService.renumberSemester(third.id, 5)
    expect(await semesterService.getActiveSemester()).toMatchObject({ id: third.id, number: 5 })
  })

  it('deletes a filled semester with everything in it and nothing else', async () => {
    vi.stubGlobal('$fetch', vi.fn().mockResolvedValue({ data: [] }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await seedSampleData(new Date(2026, 10, 18), null)
    const filled = (await semesterService.getActiveSemester())!
    const other = await semesterService.createSemester({ number: 9 })
    const overview = (await semesterService.getSemesters()).find(s => s.id === filled.id)!
    expect(overview).toMatchObject({ subjectCount: 7, eventCount: 9 })

    await expect(semesterService.deleteSemester(filled.id)).rejects.toThrow(ConflictException)
    await semesterService.setActiveSemester(other.id)
    await semesterService.deleteSemester(filled.id)

    expect(await semesterService.getSemesters()).toEqual([expect.objectContaining({ id: other.id, subjectCount: 0, eventCount: 0 })])
    const rows = Object.fromEntries((await countData()).map(t => [t.label, t.rows]))
    expect(rows).toMatchObject({ 'blok': 2, 'dosen': 3, 'mata kuliah': 0, 'masa kuliah': 0, 'waktu kuliah': 0, 'perubahan jadwal': 0, 'tugas dan event': 0 })
  })

  it('refuses to activate a semester that does not exist', async () => {
    await expect(semesterService.setActiveSemester(999)).rejects.toThrow(NotFoundException)
  })
})

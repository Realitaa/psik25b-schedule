import type { AcademicYearsResponse, PublicScheduleBundle } from '#shared/types'
import { eventService } from '../../services/event.service'
import { academicYearService } from '../../services/academic-year.service'
import { lecturerService } from '../../services/lecturer.service'
import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'

export default defineApiHandler(async (): Promise<PublicScheduleBundle> => {
  const [years, activeYear, lecturers] = await Promise.all([
    academicYearService.getAcademicYears(),
    academicYearService.getActiveAcademicYear(),
    lecturerService.getLecturers()
  ])
  const [timetable, events] = await Promise.all([
    timetableService.getTimetable(activeYear?.id),
    activeYear ? eventService.getEvents(activeYear.id) : []
  ])

  const academicYearsData: AcademicYearsResponse = {
    years,
    activeYearId: activeYear?.id ?? null
  }

  const nowIso = new Date().toISOString()

  return {
    version: nowIso,
    activeYear: activeYear || null,
    academicYearsData,
    lecturers,
    timetable,
    events,
    cachedAt: nowIso
  }
})

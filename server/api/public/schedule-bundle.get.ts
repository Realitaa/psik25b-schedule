import type { PublicScheduleBundle } from '#shared/types'
import { eventService } from '../../services/event.service'
import { semesterService } from '../../services/semester.service'
import { holidayService } from '../../services/holiday.service'
import { lecturerService } from '../../services/lecturer.service'
import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'

export default defineApiHandler(async (): Promise<PublicScheduleBundle> => {
  const [activeSemester, lecturers, holidays] = await Promise.all([
    semesterService.getActiveSemester(),
    lecturerService.getLecturers(),
    holidayService.getHolidays()
  ])
  const [timetable, events] = await Promise.all([
    timetableService.getTimetable(activeSemester?.id),
    activeSemester ? eventService.getEvents(activeSemester.id) : []
  ])

  const nowIso = new Date().toISOString()

  return {
    version: nowIso,
    activeSemester: activeSemester || null,
    lecturers,
    timetable,
    events,
    holidays,
    cachedAt: nowIso
  }
})

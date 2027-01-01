import type { Timetable } from '#shared/types'
import { academicYearService } from '../services/academic-year.service'
import { timetableService } from '../services/timetable.service'
import { defineApiHandler } from '../utils/handler'

export default defineApiHandler(async (): Promise<Timetable> => {
  const activeYear = await academicYearService.getActiveAcademicYear()
  return await timetableService.getTimetable(activeYear?.id)
})

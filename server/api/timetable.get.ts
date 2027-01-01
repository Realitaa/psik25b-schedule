import type { Timetable } from '#shared/types'
import { semesterService } from '../services/semester.service'
import { timetableService } from '../services/timetable.service'
import { defineApiHandler } from '../utils/handler'

export default defineApiHandler(async (): Promise<Timetable> => {
  const activeSemester = await semesterService.getActiveSemester()
  return await timetableService.getTimetable(activeSemester?.id)
})

import type { SemesterOverview } from '#shared/types'
import { semesterService } from '../../services/semester.service'
import { defineApiHandler } from '../../utils/handler'

export default defineApiHandler(async (): Promise<SemesterOverview[]> => {
  return await semesterService.getSemesters()
})

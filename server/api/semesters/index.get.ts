import type { SemesterSelect } from '#shared/types'
import { semesterService } from '../../services/semester.service'
import { defineApiHandler } from '../../utils/handler'

export default defineApiHandler(async (): Promise<SemesterSelect[]> => {
  return await semesterService.getSemesters()
})

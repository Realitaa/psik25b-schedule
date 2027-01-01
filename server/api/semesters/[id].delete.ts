import { semesterService } from '../../services/semester.service'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam } from '../../utils/request'

export default defineApiHandler(async (event) => {
  await semesterService.deleteSemester(parseIdParam(event))
  return { success: true }
})

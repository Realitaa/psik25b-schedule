import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam } from '../../utils/request'

export default defineApiHandler(async (event) => {
  await timetableService.deleteClassTime(parseIdParam(event))
  return { success: true }
})

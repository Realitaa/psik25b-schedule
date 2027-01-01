import { holidayService } from '../../services/holiday.service'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam } from '../../utils/request'

export default defineApiHandler(async (event) => {
  await holidayService.deleteHoliday(parseIdParam(event))
  return { success: true }
})

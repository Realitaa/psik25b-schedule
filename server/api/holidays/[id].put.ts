import { holidayService } from '../../services/holiday.service'
import { requireUser } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam, validateBody } from '../../utils/request'
import { holidaySchema } from '../../utils/schemas'

export default defineApiHandler(async (event) => {
  const user = await requireUser(event)
  await holidayService.updateHoliday(parseIdParam(event), await validateBody(event, holidaySchema), user.id)
  return { success: true }
})

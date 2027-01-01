import { holidayService } from '../../services/holiday.service'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'
import { holidaySchema } from '../../utils/schemas'

export default defineApiHandler(async (event) => {
  const { user } = await requireUserSession(event)
  await holidayService.createHoliday(await validateBody(event, holidaySchema), user.id)
  return { success: true }
})

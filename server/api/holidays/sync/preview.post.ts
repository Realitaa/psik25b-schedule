import { z } from 'zod'
import { holidayService } from '../../../services/holiday.service'
import { requireUser } from '../../../utils/auth'
import { defineApiHandler } from '../../../utils/handler'
import { validateBody } from '../../../utils/request'
import { holidayYearSchema } from '../../../utils/schemas'

const schema = z.object({ year: holidayYearSchema })

export default defineApiHandler(async (event) => {
  const user = await requireUser(event)
  const { year } = await validateBody(event, schema)
  return await holidayService.previewSync(year, user.id)
})

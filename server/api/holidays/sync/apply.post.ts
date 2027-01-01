import { z } from 'zod'
import { holidayService } from '../../../services/holiday.service'
import { requireUser } from '../../../utils/auth'
import { defineApiHandler } from '../../../utils/handler'
import { validateBody } from '../../../utils/request'
import { dateSchema, holidayYearSchema } from '../../../utils/schemas'

const schema = z.object({ year: holidayYearSchema, dates: z.array(dateSchema).min(1, 'Pilih minimal satu perubahan') })

export default defineApiHandler(async (event) => {
  const user = await requireUser(event)
  const { year, dates } = await validateBody(event, schema)
  return { applied: await holidayService.applySync(year, dates, user.id) }
})

import { z } from 'zod'
import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'
import { classTimeSchema } from '../../utils/schemas'

const schema = classTimeSchema.extend({ periodId: z.number().int() })

export default defineApiHandler(async (event) => {
  const { periodId, ...time } = await validateBody(event, schema)
  return await timetableService.createClassTime(periodId, time)
})

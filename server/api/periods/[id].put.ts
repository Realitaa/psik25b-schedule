import { z } from 'zod'
import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam, validateBody } from '../../utils/request'
import { dateSchema } from '../../utils/schemas'

const schema = z.object({
  blockId: z.number().int().nullable(),
  startDate: dateSchema.nullable(),
  endDate: dateSchema.nullable()
})

export default defineApiHandler(async event =>
  await timetableService.updatePeriod(parseIdParam(event), await validateBody(event, schema))
)

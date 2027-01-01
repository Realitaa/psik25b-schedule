import { timetableService } from '../../../services/timetable.service'
import { defineApiHandler } from '../../../utils/handler'
import { parseIdParam, validateBody } from '../../../utils/request'
import { classTimeSchema, dateSchema } from '../../../utils/schemas'

const schema = classTimeSchema.extend({ from: dateSchema })

export default defineApiHandler(async (event) => {
  await timetableService.moveClassTimePermanently(parseIdParam(event), await validateBody(event, schema))
  return { success: true }
})

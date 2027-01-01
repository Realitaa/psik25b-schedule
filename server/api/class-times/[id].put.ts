import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam, validateBody } from '../../utils/request'
import { classTimeSchema } from '../../utils/schemas'

export default defineApiHandler(async event =>
  await timetableService.updateClassTime(parseIdParam(event), await validateBody(event, classTimeSchema))
)

import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam, validateBody } from '../../utils/request'
import { blockSchema } from '../../utils/schemas'

export default defineApiHandler(async event =>
  await timetableService.updateBlock(parseIdParam(event), await validateBody(event, blockSchema))
)

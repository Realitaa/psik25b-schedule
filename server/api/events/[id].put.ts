import { eventService } from '../../services/event.service'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam, validateBody } from '../../utils/request'
import { eventSchema } from '../../utils/schemas'

export default defineApiHandler(async event =>
  await eventService.updateEvent(parseIdParam(event), await validateBody(event, eventSchema.partial()))
)

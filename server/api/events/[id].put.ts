import { eventService } from '../../services/event.service'
import { pushService } from '../../services/push.service'
import { defineApiHandler } from '../../utils/handler'
import { announceLater } from '../../utils/push'
import { parseIdParam, validateBody } from '../../utils/request'
import { eventSchema, notifySchema } from '../../utils/schemas'

export default defineApiHandler(async (event) => {
  const { notify } = await validateBody(event, notifySchema)
  const updated = await eventService.updateEvent(parseIdParam(event), await validateBody(event, eventSchema.partial()))
  if (notify) announceLater(event, () => pushService.announceEvent(updated, 'updated'))
  return updated
})

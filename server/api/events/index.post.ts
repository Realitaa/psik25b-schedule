import { eventService } from '../../services/event.service'
import { pushService } from '../../services/push.service'
import { requireUser } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { announceLater } from '../../utils/push'
import { validateBody } from '../../utils/request'
import { eventSchema, notifySchema } from '../../utils/schemas'

export default defineApiHandler(async (event) => {
  const user = await requireUser(event)
  const { notify } = await validateBody(event, notifySchema)
  const body = await validateBody(event, eventSchema)
  const created = await eventService.createEvent({ ...body, authorId: user.id })
  if (notify) announceLater(event, () => pushService.announceEvent(created, 'created'))
  return created
})

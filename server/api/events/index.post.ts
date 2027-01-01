import { eventService } from '../../services/event.service'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'
import { eventSchema } from '../../utils/schemas'

export default defineApiHandler(async (event) => {
  const { user } = await getUserSession(event)
  const body = await validateBody(event, eventSchema)
  return await eventService.createEvent({ ...body, authorId: user?.id })
})

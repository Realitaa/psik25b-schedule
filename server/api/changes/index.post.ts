import { pushService } from '../../services/push.service'
import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { announceLater } from '../../utils/push'
import { validateBody } from '../../utils/request'
import { changeSchema, notifySchema } from '../../utils/schemas'

export default defineApiHandler(async (event) => {
  const { notify } = await validateBody(event, notifySchema)
  const change = await timetableService.saveChange(await validateBody(event, changeSchema))
  if (notify) announceLater(event, () => pushService.announceChange(change))
  return change
})

import { pushService } from '../../../services/push.service'
import { timetableService } from '../../../services/timetable.service'
import { defineApiHandler } from '../../../utils/handler'
import { announceLater } from '../../../utils/push'
import { parseIdParam, validateBody } from '../../../utils/request'
import { classTimeSchema, dateSchema, notifySchema } from '../../../utils/schemas'

const schema = classTimeSchema.extend({ from: dateSchema })

export default defineApiHandler(async (event) => {
  const id = parseIdParam(event)
  const { notify } = await validateBody(event, notifySchema)
  const move = await validateBody(event, schema)
  await timetableService.moveClassTimePermanently(id, move)
  if (notify) announceLater(event, () => pushService.announcePermanentMove(id, move))
  return { success: true }
})

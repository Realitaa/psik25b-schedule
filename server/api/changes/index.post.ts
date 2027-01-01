import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'
import { changeSchema } from '../../utils/schemas'

export default defineApiHandler(async event => await timetableService.saveChange(await validateBody(event, changeSchema)))

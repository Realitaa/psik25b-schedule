import { z } from 'zod'
import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'
import { blockSchema } from '../../utils/schemas'

const schema = blockSchema.extend({ academicYearId: z.number().int() })

export default defineApiHandler(async event => await timetableService.createBlock(await validateBody(event, schema)))

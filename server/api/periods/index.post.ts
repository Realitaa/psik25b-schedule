import { z } from 'zod'
import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'
import { classTimeSchema } from '../../utils/schemas'

const schema = z.object({
  subjectId: z.number('Mata kuliah wajib dipilih').int(),
  blockIds: z.array(z.number().int().nullable()).min(1, 'Pilih minimal satu blok'),
  times: z.array(classTimeSchema)
})

export default defineApiHandler(async event => await timetableService.createPeriods(await validateBody(event, schema)))

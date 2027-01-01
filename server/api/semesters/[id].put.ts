import { z } from 'zod'
import { semesterService } from '../../services/semester.service'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam, validateBody } from '../../utils/request'
import { semesterNumberSchema } from '../../utils/schemas'

const schema = z.object({ number: semesterNumberSchema })

export default defineApiHandler(async (event) => {
  const { number } = await validateBody(event, schema)
  return await semesterService.renumberSemester(parseIdParam(event), number)
})

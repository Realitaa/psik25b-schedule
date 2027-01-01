import { z } from 'zod'
import type { SemesterSelect } from '#shared/types'
import { semesterService } from '../../services/semester.service'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'
import { semesterNumberSchema } from '../../utils/schemas'

const createSemesterSchema = z.object({
  number: semesterNumberSchema,
  isActive: z.boolean().optional()
})

export default defineApiHandler(async (event): Promise<SemesterSelect> => {
  const body = await validateBody(event, createSemesterSchema)
  return await semesterService.createSemester(body)
})

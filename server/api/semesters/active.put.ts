import { z } from 'zod'
import { semesterService } from '../../services/semester.service'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'

const setActiveSchema = z.object({
  id: z.number().int().nullable()
})

export default defineApiHandler(async (event): Promise<{ success: boolean }> => {
  const body = await validateBody(event, setActiveSchema)
  await semesterService.setActiveSemester(body.id)
  return { success: true }
})

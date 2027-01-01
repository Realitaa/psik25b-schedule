import { z } from 'zod'
import type { SemesterSelect } from '#shared/types'
import { semesterService } from '../../services/semester.service'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'

const createSemesterSchema = z.object({
  number: z.number('Nomor semester wajib diisi').int('Nomor semester harus bilangan bulat').min(1, 'Nomor semester minimal 1').max(20, 'Nomor semester maksimal 20'),
  isActive: z.boolean().optional()
})

export default defineApiHandler(async (event): Promise<SemesterSelect> => {
  const body = await validateBody(event, createSemesterSchema)
  return await semesterService.createSemester(body)
})

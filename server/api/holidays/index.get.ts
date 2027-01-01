import { holidayService } from '../../services/holiday.service'
import { requireUser } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'

// Memuat nama pengurus, jadi hanya untuk yang sudah login. Beranda memakai schedule-bundle.
export default defineApiHandler(async (event) => {
  await requireUser(event)
  return await holidayService.getOverview()
})

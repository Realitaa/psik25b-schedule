import { holidayService } from '../../services/holiday.service'
import { defineApiHandler } from '../../utils/handler'

// Memuat nama pengurus, jadi hanya untuk yang sudah login. Beranda memakai schedule-bundle.
export default defineApiHandler(async (event) => {
  await requireUserSession(event, { message: 'Silakan masuk terlebih dahulu' })
  return await holidayService.getOverview()
})

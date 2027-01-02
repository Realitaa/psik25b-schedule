import { aiSettingsService } from '../../../services/ai-settings.service'
import { requireSuperadmin } from '../../../utils/auth'
import { defineApiHandler } from '../../../utils/handler'

export default defineApiHandler(async (event) => {
  await requireSuperadmin(event)
  await aiSettingsService.deleteSettings()
  return { success: true }
})

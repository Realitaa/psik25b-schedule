import { aiSettingsService } from '../../../services/ai-settings.service'
import { requireSuperadmin } from '../../../utils/auth'
import { defineApiHandler } from '../../../utils/handler'

export default defineApiHandler(async (event) => {
  await requireSuperadmin(event)
  return { settings: await aiSettingsService.getSettings() }
})

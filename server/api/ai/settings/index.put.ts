import { aiSettingsSchema } from '#shared/utils/ai'
import { aiSettingsService } from '../../../services/ai-settings.service'
import { requireSuperadmin } from '../../../utils/auth'
import { defineApiHandler } from '../../../utils/handler'
import { validateBody } from '../../../utils/request'

export default defineApiHandler(async (event) => {
  await requireSuperadmin(event)
  await aiSettingsService.saveSettings(await validateBody(event, aiSettingsSchema))
  return { success: true }
})

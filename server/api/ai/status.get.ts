import { aiSettingsService } from '../../services/ai-settings.service'
import { requireUser } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'

export default defineApiHandler(async (event) => {
  await requireUser(event)
  return { ready: await aiSettingsService.getConfig() !== null }
})

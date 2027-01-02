import { transcriptSchema } from '#shared/utils/ai'
import { aiService } from '../../services/ai.service'
import { requireUser } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { aiRateLimiter } from '../../utils/rate-limiter'
import { validateBody } from '../../utils/request'

export default defineApiHandler(async (event) => {
  const user = await requireUser(event)
  const { subjectId, transcript } = await validateBody(event, transcriptSchema)
  aiRateLimiter.check(`ai:${user.id}`, 10, 10 * 60 * 1000, 'Terlalu sering meminta saran AI. Coba lagi beberapa menit lagi.')
  return await aiService.suggestEvents(subjectId, transcript)
})

import { z } from 'zod'
import { nameSchema } from '#shared/utils/account'
import { accountService } from '../../services/account.service'
import { requireUser, saveSession } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'

const schema = z.object({ name: nameSchema })

export default defineApiHandler(async (event) => {
  const user = await requireUser(event)
  const { name } = await validateBody(event, schema)
  await saveSession(event, await accountService.updateOwnName(user, name))
  return { success: true }
})

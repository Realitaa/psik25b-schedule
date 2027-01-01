import { z } from 'zod'
import { currentPasswordSchema, newPasswordSchema } from '#shared/utils/account'
import { accountService } from '../../services/account.service'
import { requireUser, saveSession } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'

const schema = z.object({ currentPassword: currentPasswordSchema, newPassword: newPasswordSchema })

/** Perangkat lain harus masuk lagi, perangkat ini tetap masuk */
export default defineApiHandler(async (event) => {
  const user = await requireUser(event)
  const body = await validateBody(event, schema)
  await saveSession(event, await accountService.changeOwnPassword(user, body))
  return { success: true }
})

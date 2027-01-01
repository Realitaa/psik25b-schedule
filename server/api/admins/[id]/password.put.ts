import { z } from 'zod'
import { newPasswordSchema } from '#shared/utils/account'
import { accountService } from '../../../services/account.service'
import { requireSuperadmin } from '../../../utils/auth'
import { defineApiHandler } from '../../../utils/handler'
import { parseIdParam, validateBody } from '../../../utils/request'

const schema = z.object({ password: newPasswordSchema })

/** Admin itu harus masuk lagi dengan password barunya */
export default defineApiHandler(async (event) => {
  await requireSuperadmin(event)
  const { password } = await validateBody(event, schema)
  await accountService.resetAdminPassword(parseIdParam(event), password)
  return { success: true }
})

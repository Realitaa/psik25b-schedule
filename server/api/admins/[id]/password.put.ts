import { z } from 'zod'
import { loginKeySchema } from '#shared/utils/account'
import { accountService } from '../../../services/account.service'
import { requireSuperadmin } from '../../../utils/auth'
import { defineApiHandler } from '../../../utils/handler'
import { parseIdParam, validateBody } from '../../../utils/request'

const schema = z.object({ loginKey: loginKeySchema })

/** Admin itu harus masuk lagi dengan password barunya */
export default defineApiHandler(async (event) => {
  await requireSuperadmin(event)
  const { loginKey } = await validateBody(event, schema)
  await accountService.resetAdminPassword(parseIdParam(event), loginKey)
  return { success: true }
})

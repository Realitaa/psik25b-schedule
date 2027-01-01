import { z } from 'zod'
import { nameSchema } from '#shared/utils/account'
import { accountService } from '../../services/account.service'
import { requireSuperadmin } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam, validateBody } from '../../utils/request'

const schema = z.object({ name: nameSchema })

export default defineApiHandler(async (event) => {
  await requireSuperadmin(event)
  const { name } = await validateBody(event, schema)
  await accountService.renameAdmin(parseIdParam(event), name)
  return { success: true }
})

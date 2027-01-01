import { z } from 'zod'
import { nameSchema, newPasswordSchema, usernameSchema } from '#shared/utils/account'
import { accountService } from '../../services/account.service'
import { requireSuperadmin } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'

const schema = z.object({ name: nameSchema, username: usernameSchema, password: newPasswordSchema })

export default defineApiHandler(async (event) => {
  await requireSuperadmin(event)
  return await accountService.createAdmin(await validateBody(event, schema))
})

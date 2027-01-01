import { z } from 'zod'
import { loginKeySchema } from '#shared/utils/account'
import { accountService } from '../../services/account.service'
import { requireUser } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'

const schema = z.object({ loginKey: loginKeySchema })

// POST, karena Nitro di Workers tidak membaca isi request DELETE
export default defineApiHandler(async (event) => {
  const user = await requireUser(event)
  const { loginKey } = await validateBody(event, schema)
  await accountService.deleteOwnAccount(user, loginKey)
  await clearUserSession(event)
  return { success: true }
})

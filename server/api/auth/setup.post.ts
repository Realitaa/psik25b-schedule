import { z } from 'zod'
import { loginKeySchema } from '#shared/utils/account'
import { authService } from '../../services/auth.service'
import { getClientIp, saveSession, toSessionUser } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'

const schema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi').max(100, 'Username atau kode pembuka salah'),
  setupCode: z.string().min(1, 'Kode pembuka wajib diisi').max(1000, 'Username atau kode pembuka salah'),
  loginKey: loginKeySchema
})

export default defineApiHandler(async (event) => {
  const user = await authService.setUpSuperadmin(await validateBody(event, schema), getClientIp(event))
  await saveSession(event, user)
  await setUserSession(event, { loggedInAt: new Date() })
  return { user: toSessionUser(user) }
})

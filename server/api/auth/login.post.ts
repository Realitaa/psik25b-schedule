import { z } from 'zod'
import { loginKeySchema } from '#shared/utils/account'
import { authService } from '../../services/auth.service'
import { getClientIp, saveSession, toSessionUser } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username tidak boleh kosong').max(100, 'Username atau password salah'),
  loginKey: loginKeySchema
})

export default defineApiHandler(async (event) => {
  const user = await authService.authenticate(await validateBody(event, loginSchema), getClientIp(event))
  await saveSession(event, user)
  await setUserSession(event, { loggedInAt: new Date() })
  return { user: toSessionUser(user) }
})

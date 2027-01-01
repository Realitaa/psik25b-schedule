import { z } from 'zod'
import { authService } from '../../services/auth.service'
import { saveSession, toSessionUser } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { validateBody } from '../../utils/request'

const loginSchema = z.object({
  username: z.string().min(1, 'Username tidak boleh kosong'),
  password: z.string().min(1, 'Password tidak boleh kosong')
})

export default defineApiHandler(async (event) => {
  const credentials = await validateBody(event, loginSchema)
  const user = await authService.authenticate(credentials)

  await saveSession(event, user)
  await setUserSession(event, { loggedInAt: new Date() })

  return { user: toSessionUser(user) }
})

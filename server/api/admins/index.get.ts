import { accountService } from '../../services/account.service'
import { requireSuperadmin } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'

export default defineApiHandler(async (event) => {
  await requireSuperadmin(event)
  return await accountService.getAdmins()
})

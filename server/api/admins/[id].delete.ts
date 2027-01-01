import { accountService } from '../../services/account.service'
import { requireSuperadmin } from '../../utils/auth'
import { defineApiHandler } from '../../utils/handler'
import { parseIdParam } from '../../utils/request'

export default defineApiHandler(async (event) => {
  await requireSuperadmin(event)
  await accountService.deleteAdmin(parseIdParam(event))
  return { success: true }
})

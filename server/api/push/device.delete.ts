import { pushService } from '../../services/push.service'
import { defineApiHandler } from '../../utils/handler'
import { limitPushRequests } from '../../utils/push'
import { validateBody } from '../../utils/request'
import { pushDeviceSchema } from '../../utils/schemas'

export default defineApiHandler(async (event) => {
  limitPushRequests(event)
  const { fid } = await validateBody(event, pushDeviceSchema.pick({ fid: true }))
  await pushService.deleteDevice(fid)
  return { success: true }
})

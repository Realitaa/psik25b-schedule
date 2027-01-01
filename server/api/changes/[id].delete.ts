import { pushService } from '../../services/push.service'
import { timetableService } from '../../services/timetable.service'
import { defineApiHandler } from '../../utils/handler'
import { announceLater } from '../../utils/push'
import { parseIdParam } from '../../utils/request'

export default defineApiHandler(async (event) => {
  const id = parseIdParam(event)
  // Hanya diberitahukan bila perubahannya dulu juga diberitahukan
  const undo = await pushService.prepareUndo(id).catch((err) => {
    console.error('[Push] Pembatalan tidak bisa diberitahukan', err)
    return null
  })
  await timetableService.deleteChange(id)
  if (undo) announceLater(event, () => pushService.announce(undo))
  return { success: true }
})

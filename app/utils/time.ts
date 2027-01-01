import type { TimeAndPlace } from '#shared/types'

export function emptyTime(): TimeAndPlace {
  return { timeStart: '08:00', timeEnd: '10:30', isOnline: false, building: null, floor: null, room: null }
}

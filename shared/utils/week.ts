import type { ScheduleWithSubject } from '../types'
import { DAYS_LIST, calculateNextScheduleOccurrence, formatYMDDate, timeToMinutes } from './date'

/**
 * - normal: pertemuan rutin
 * - moved: jadwal pengganti dari pertemuan yang dipindah
 * - extra: kuliah tambahan satu kali
 * - away: pertemuan rutin yang minggu ini dipindah ke waktu lain
 * - skipped: pertemuan rutin yang minggu ini ditiadakan
 */
export type WeekSlotState = 'normal' | 'moved' | 'extra' | 'away' | 'skipped'

export interface WeekSlot {
  key: string
  schedule: ScheduleWithSubject
  date: string // YYYY-MM-DD
  dayIndex: number // 0 = Senin
  state: WeekSlotState
  /** Untuk `away`: jadwal penggantinya. Untuk `moved`: jadwal asalnya. */
  related?: ScheduleWithSubject
}

export const SUBJECT_TAPE_COUNT = 7

export function addDays(date: Date, amount: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  result.setDate(result.getDate() + amount)
  return result
}

export function getMonday(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7))
}

export function isLiveSlot(slot: WeekSlot): boolean {
  return slot.state !== 'away' && slot.state !== 'skipped'
}

/** Tanggal kalender (WIB) dari sebuah timestamp ISO */
export function toWibYMD(iso?: string | null): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return formatYMDDate(new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })))
}

/** Pertemuan rutin yang sedang menunggu saat jadwal pengganti dibuat */
function getReplacedDate(parent: ScheduleWithSubject, replacement: ScheduleWithSubject): string | null {
  // SQLite CURRENT_TIMESTAMP berformat "YYYY-MM-DD HH:MM:SS" dalam UTC
  const raw = replacement.createdAt
  const createdAt = raw ? new Date(raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`) : null
  if (!createdAt || Number.isNaN(createdAt.getTime())) return null
  return toWibYMD(calculateNextScheduleOccurrence(parent.day, parent.timeEnd, createdAt))
}

export function buildWeek(schedules: ScheduleWithSubject[], monday: Date): WeekSlot[] {
  const dates = DAYS_LIST.map((_, i) => formatYMDDate(addDays(monday, i)))
  const slots: WeekSlot[] = []

  for (const schedule of schedules) {
    if (schedule.status === 'ended') continue

    if (schedule.type !== 'regular') {
      const date = toWibYMD(schedule.endDate)
      const dayIndex = date ? dates.indexOf(date) : -1
      if (!date || dayIndex === -1 || schedule.status === 'skipped') continue
      slots.push({
        key: `${schedule.id}-${date}`,
        schedule,
        date,
        dayIndex,
        state: schedule.type === 'temporary_move' ? 'moved' : 'extra',
        related: schedules.find(s => s.id === schedule.parentScheduleId)
      })
      continue
    }

    const dayIndex = DAYS_LIST.indexOf(schedule.day)
    const date = dates[dayIndex]
    if (!date) continue

    // Database belum menyimpan pertemuan mana yang digantikan. Pertemuan rutin hanya
    // dianggap pindah bila penggantinya ada di minggu yang sama, supaya tidak ada
    // kuliah yang keliru ditampilkan kosong.
    const replacement = schedules.find((s) => {
      const target = s.type === 'temporary_move' && s.parentScheduleId === schedule.id ? toWibYMD(s.endDate) : null
      return target !== null && dates.includes(target) && getReplacedDate(schedule, s) === date
    })

    let state: WeekSlotState = 'normal'
    if (replacement) {
      state = 'away'
    } else if (schedule.status === 'skipped' && (!schedule.skippedUntil || toWibYMD(schedule.skippedUntil) === date)) {
      state = 'skipped'
    }

    slots.push({ key: `${schedule.id}-${date}`, schedule, date, dayIndex, state, related: replacement })
  }

  return slots.sort((a, b) =>
    a.dayIndex - b.dayIndex || timeToMinutes(a.schedule.timeStart) - timeToMinutes(b.schedule.timeStart)
  )
}

/** Kuliah yang belum selesai, dari sekarang sampai akhir minggu depan */
export function getUpcomingSlots(schedules: ScheduleWithSubject[], now: Date): WeekSlot[] {
  const monday = getMonday(now)
  const today = formatYMDDate(now)
  const minutes = now.getHours() * 60 + now.getMinutes()

  return [...buildWeek(schedules, monday), ...buildWeek(schedules, addDays(monday, 7))].filter(slot =>
    isLiveSlot(slot)
    && (slot.date > today || (slot.date === today && timeToMinutes(slot.schedule.timeEnd) >= minutes))
  )
}

/** Membagi pertemuan yang jamnya bertabrakan ke kolom berdampingan */
export function assignLanes(slots: WeekSlot[]): Map<string, { lane: number, lanes: number }> {
  const result = new Map<string, { lane: number, lanes: number }>()
  const sorted = [...slots].sort((a, b) => timeToMinutes(a.schedule.timeStart) - timeToMinutes(b.schedule.timeStart))
  let cluster: { key: string, lane: number }[] = []
  let laneEnds: number[] = []

  const flush = () => {
    for (const item of cluster) result.set(item.key, { lane: item.lane, lanes: laneEnds.length })
    cluster = []
    laneEnds = []
  }

  for (const slot of sorted) {
    const start = timeToMinutes(slot.schedule.timeStart)
    const end = timeToMinutes(slot.schedule.timeEnd)
    if (laneEnds.length > 0 && laneEnds.every(laneEnd => laneEnd <= start)) flush()
    const free = laneEnds.findIndex(laneEnd => laneEnd <= start)
    const lane = free === -1 ? laneEnds.length : free
    laneEnds[lane] = end
    cluster.push({ key: slot.key, lane })
  }
  flush()

  return result
}

/** Warna tetap per mata kuliah, berurutan menurut id */
export function getSubjectTapes(schedules: ScheduleWithSubject[]): Map<number, string> {
  const ids = [...new Set(schedules.map(s => s.subjectId))].sort((a, b) => a - b)
  return new Map(ids.map((id, i) => [id, `var(--tape-${(i % SUBJECT_TAPE_COUNT) + 1})`]))
}

export function formatClock(time?: string | null): string {
  return time ? time.replace(':', '.') : '–'
}

/** Nama tempat singkat untuk judul dan kotak jadwal */
export function formatShortPlace(schedule: ScheduleWithSubject): string {
  if (schedule.isOnline) return 'Daring'
  if (schedule.room) return /^\d/.test(schedule.room) ? `Ruang ${schedule.room}` : schedule.room
  return schedule.building || 'Tempat belum ditentukan'
}

/** Tempat lengkap: ruang, gedung, lantai */
export function formatPlace(schedule: ScheduleWithSubject): string {
  if (schedule.isOnline || (!schedule.room && !schedule.floor)) return formatShortPlace(schedule)
  const floor = schedule.floor && /^\d+$/.test(schedule.floor) ? `lantai ${schedule.floor}` : schedule.floor
  return [schedule.room ? formatShortPlace(schedule) : null, schedule.building, floor].filter(Boolean).join(', ')
}

/** Potongan kalimat, misalnya "13.00 di Lab 2" atau "13.00 daring" */
export function formatTimeAndPlace(schedule: ScheduleWithSubject, time = schedule.timeStart): string {
  if (schedule.isOnline) return `${formatClock(time)} daring`
  if (!schedule.room && !schedule.building) return formatClock(time)
  return `${formatClock(time)} di ${formatShortPlace(schedule)}`
}

export function getSlotLabel(slot: WeekSlot): string {
  switch (slot.state) {
    case 'away': return slot.related ? `Pindah ke ${slot.related.day} ${formatClock(slot.related.timeStart)}` : 'Dipindah'
    case 'moved': return slot.related ? `Dari ${slot.related.day}` : 'Jadwal pengganti'
    case 'extra': return 'Hanya sekali'
    case 'skipped': return 'Ditiadakan'
    default: return ''
  }
}

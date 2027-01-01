import type {
  ClassTimeSelect,
  EventSelect,
  HolidayItem,
  PermanentMoveDTO,
  PushTopic,
  ScheduleChangeSelect,
  TimeAndPlace,
  Timetable
} from '#shared/types'
import { formatYMDDate, timeToMinutes, toWibDate, wibToTime } from '#shared/utils/date'
import { EVENT_KINDS, formatEventTime } from '#shared/utils/event'
import {
  formatClock,
  formatClockRange,
  formatPlace,
  formatShortDate,
  formatTimeAndPlace,
  getDayName,
  getSlotLabel,
  getUpcomingSlots,
  shiftYMD
} from '#shared/utils/week'

export interface PushMessage {
  topic: PushTopic
  title: string
  body: string
  url: string
  dedupeKey: string
  expiresAt: number
}

type Change = Omit<ScheduleChangeSelect, 'id'>

const DAY_MS = 24 * 60 * 60 * 1000
const MAX_AGE_MS = 14 * DAY_MS
export const CLASS_REMINDER_MINUTES = 30
// Pengingat tenggat dikirim sore hari, dan berhenti sebelum malam
const DEADLINE_HOURS = { from: 17, until: 21 }

const formatDay = (ymd: string) => `${getDayName(ymd)}, ${formatShortDate(ymd)}`

/** Jam dan tempat sesudah perubahan, atau null bila ditiadakan */
function getNewTime(change: Change): (TimeAndPlace & { date: string }) | null {
  const { newDate, timeStart, timeEnd, isOnline, building, floor, room } = change
  return newDate && timeStart && timeEnd ? { date: newDate, timeStart, timeEnd, isOnline, building, floor, room } : null
}

/** Kapan pertemuan yang terdampak sudah lewat semua */
function getChangeEnd(change: Change, origin: ClassTimeSelect | undefined): number {
  const next = getNewTime(change)
  return Math.max(
    change.originalDate && origin ? wibToTime(change.originalDate, origin.timeEnd) : 0,
    next ? wibToTime(next.date, next.timeEnd) : 0
  )
}

function describeChange(change: Change, name: string, origin: ClassTimeSelect | undefined): { title: string, body: string } {
  const next = getNewTime(change)
  const originalDay = change.originalDate ? formatDay(change.originalDate) : ''

  if (!next) {
    return { title: `${name} ditiadakan`, body: `Tidak ada kuliah ${originalDay} ${formatClock(origin?.timeStart)}.` }
  }
  const when = `${formatDay(next.date)} ${formatTimeAndPlace(next)}`
  if (!origin || !change.originalDate) return { title: `${name} ada kuliah tambahan`, body: `${when}, hanya sekali.` }

  const sameTime = next.date === change.originalDate && next.timeStart === origin.timeStart && next.timeEnd === origin.timeEnd
  if (!sameTime) {
    return { title: `${name} pindah jadwal`, body: `Dari ${originalDay} ${formatClock(origin.timeStart)} ke ${when}.` }
  }
  const what = next.isOnline === origin.isOnline ? 'pindah tempat' : next.isOnline ? 'jadi daring' : 'jadi tatap muka'
  return { title: `${name} ${what}`, body: `${when}.` }
}

const limitAge = (time: number, now: Date) => Math.min(time, now.getTime() + MAX_AGE_MS)

/** null bila pertemuannya sudah lewat */
export function buildChangeMessage(change: ScheduleChangeSelect, name: string, origin: ClassTimeSelect | undefined, now: Date): PushMessage | null {
  const end = getChangeEnd(change, origin)
  if (end <= now.getTime()) return null
  return {
    topic: 'schedule',
    ...describeChange(change, name, origin),
    url: '/#schedule',
    dedupeKey: `${getChangeKey(change.id)}${now.getTime()}`,
    expiresAt: limitAge(end, now)
  }
}

export const getChangeKey = (id: number) => `change:${id}:`

export function buildUndoMessage(change: ScheduleChangeSelect, name: string, origin: ClassTimeSelect | undefined, now: Date): PushMessage | null {
  const end = getChangeEnd(change, origin)
  if (end <= now.getTime()) return null
  const next = getNewTime(change)
  return {
    topic: 'schedule',
    ...(origin && change.originalDate
      ? { title: `${name} kembali ke jadwal biasa`, body: `${formatDay(change.originalDate)} ${formatTimeAndPlace(origin)}.` }
      : { title: `Kuliah tambahan ${name} batal`, body: next ? `Tidak ada kuliah ${formatDay(next.date)} ${formatClock(next.timeStart)}.` : '' }),
    url: '/#schedule',
    dedupeKey: `undo:${change.id}:${now.getTime()}`,
    expiresAt: limitAge(end, now)
  }
}

export function buildPermanentMoveMessage(classTimeId: number, name: string, { from, ...time }: PermanentMoveDTO, now: Date): PushMessage {
  return {
    topic: 'schedule',
    title: `${name} pindah jadwal seterusnya`,
    body: `Mulai minggu ${formatShortDate(from)}: setiap ${time.day} ${formatClockRange(time)}, ${formatPlace(time)}.`,
    url: '/#schedule',
    dedupeKey: `move:${classTimeId}:${now.getTime()}`,
    expiresAt: now.getTime() + MAX_AGE_MS
  }
}

export function buildEventMessage(event: EventSelect, action: 'created' | 'updated', now: Date): PushMessage | null {
  const end = event.kind !== 'event'
    ? event.endDate ? Date.parse(event.endDate) : Infinity
    : event.eventDate ? wibToTime(event.eventDate, event.timeEnd || event.timeStart || '23:59') : Infinity
  if (end <= now.getTime()) return null
  const { label } = EVENT_KINDS[event.kind]
  return {
    topic: event.kind,
    title: `${label} ${action === 'created' ? 'baru' : 'diubah'}: ${event.title}`,
    body: [event.subject?.name, formatEventTime(event)].filter(Boolean).join('. '),
    url: '/#tasks',
    dedupeKey: `event:${event.id}:${now.getTime()}`,
    expiresAt: limitAge(end, now)
  }
}

/** Kuliah yang mulai dalam 30 menit. Kuliah rutin dianggap tidak ada di hari libur. */
export function buildClassReminders(timetable: Timetable, holidays: HolidayItem[], now: Date): PushMessage[] {
  const wib = toWibDate(now)
  const today = formatYMDDate(wib)
  const minutes = wib.getHours() * 60 + wib.getMinutes()
  const isHoliday = holidays.some(holiday => holiday.date === today)

  return getUpcomingSlots(timetable, wib)
    .filter((slot) => {
      const wait = timeToMinutes(slot.timeStart) - minutes
      return slot.date === today && wait > 0 && wait <= CLASS_REMINDER_MINUTES && !(isHoliday && slot.state === 'normal')
    })
    .map((slot) => {
      const label = getSlotLabel(slot)
      return {
        topic: 'class',
        title: `${slot.name} mulai ${formatClock(slot.timeStart)}`,
        body: `${formatPlace(slot)}.${label ? ` ${label}.` : ''}`,
        url: '/#schedule',
        dedupeKey: `class:${slot.key}:${slot.date}:${slot.timeStart}`,
        expiresAt: wibToTime(slot.date, slot.timeStart)
      }
    })
}

/** Tugas dan event yang jatuh besok. Info tidak punya tenggat. */
export function buildDeadlineReminders(events: EventSelect[], now: Date): PushMessage[] {
  const wib = toWibDate(now)
  if (wib.getHours() < DEADLINE_HOURS.from || wib.getHours() >= DEADLINE_HOURS.until) return []
  const tomorrow = shiftYMD(formatYMDDate(wib), 1)
  const getDate = (event: EventSelect) => event.kind === 'event'
    ? event.eventDate
    : event.kind === 'task' && event.endDate ? formatYMDDate(toWibDate(new Date(event.endDate))) : null

  return events.filter(event => getDate(event) === tomorrow).map(event => ({
    topic: 'deadline',
    title: `Besok: ${event.title}`,
    body: [event.subject?.name, formatEventTime(event)].filter(Boolean).join('. '),
    url: '/#tasks',
    dedupeKey: `deadline:${event.id}:${tomorrow}`,
    expiresAt: now.getTime() + 12 * 60 * 60 * 1000
  }))
}

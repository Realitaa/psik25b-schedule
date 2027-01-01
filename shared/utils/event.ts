import type { EventKind, EventSelect } from '../types'
import { formatEventEndDate, formatYMDDate, timeToMinutes } from './date'
import { formatClock, formatShortDate, getDayName } from './week'

export const EVENT_KINDS: Record<EventKind, { label: string, icon: string }> = {
  task: { label: 'Tugas', icon: 'i-lucide-clipboard-list' },
  event: { label: 'Event', icon: 'i-lucide-calendar-check' },
  info: { label: 'Info', icon: 'i-lucide-info' }
}

export function isEventPast(event: EventSelect, now: Date): boolean {
  if (event.kind !== 'event') return Boolean(event.endDate && new Date(event.endDate) < now)
  if (!event.eventDate) return false
  const today = formatYMDDate(now)
  if (event.eventDate !== today) return event.eventDate < today
  const end = event.timeEnd || event.timeStart
  return Boolean(end && timeToMinutes(end) < now.getHours() * 60 + now.getMinutes())
}

/** Yang paling dekat lebih dulu, tanpa tanggal paling akhir */
export function sortEvents(events: EventSelect[]): EventSelect[] {
  const key = (e: EventSelect) => e.kind === 'event'
    ? `${e.eventDate || '9999'}T${e.timeStart || '00:00'}`
    : e.endDate || '9999'
  return [...events].sort((a, b) => key(a).localeCompare(key(b)))
}

export function formatEventTime(event: EventSelect): string {
  if (event.kind !== 'event') {
    if (!event.endDate) return event.kind === 'task' ? 'Tanpa batas waktu' : ''
    return `${event.kind === 'task' ? 'Kumpul sebelum' : 'Sampai'} ${formatEventEndDate(event.endDate)}`
  }
  if (!event.eventDate) return 'Tanggal belum ditentukan'
  const time = event.timeStart ? `, ${formatClock(event.timeStart)}${event.timeEnd ? `–${formatClock(event.timeEnd)}` : ''}` : ''
  return `${getDayName(event.eventDate)}, ${formatShortDate(event.eventDate)}${time}${event.place ? ` di ${event.place}` : ''}`
}

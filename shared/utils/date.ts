export const DAYS_INDONESIAN = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const
export const DAYS_LIST: string[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

export const DAY_ORDER_MAP: Record<string, number> = {
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6,
  Minggu: 7
}

export const DAY_INDEX_MAP: Record<string, number> = {
  Minggu: 0,
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6
}

export function formatIndonesianDate(date?: Date | string | number | null, options?: Intl.DateTimeFormatOptions): string {
  if (!date) return ''
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return ''

  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }

  return new Intl.DateTimeFormat('id-ID', options || defaultOptions).format(d)
}

export function formatIndonesianDateTime(date?: Date | string | number | null): string {
  if (!date) return ''
  const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date
  if (Number.isNaN(d.getTime())) return ''

  return d.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).replace(/\./g, ':') + ' WIB'
}

export function formatEventEndDate(dateStr?: string | null, fallback = 'Tanpa batas waktu (Permanen)'): string {
  if (!dateStr) return fallback
  try {
    const d = new Date(dateStr)
    if (Number.isNaN(d.getTime())) return dateStr
    return d.toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).replace(/\./g, ':') + ' WIB'
  } catch {
    return dateStr
  }
}

export function formatYMDDate(date?: Date | null): string {
  const d = date || new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const dayNum = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${dayNum}`
}

/** Waktu WIB sebagai jam lokal, untuk server yang berjalan di UTC */
export function toWibDate(date: Date): Date {
  return new Date(date.getTime() + (7 * 60 + date.getTimezoneOffset()) * 60 * 1000)
}

/** "2026-11-23" dan "08:00" (WIB) menjadi epoch ms */
export function wibToTime(ymd: string, time: string): number {
  return Date.parse(`${ymd}T${time}:00+07:00`)
}

export function timeToMinutes(timeStr?: string | null): number {
  if (!timeStr) return 0
  const [h, m] = timeStr.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function sortSchedulesByDayAndTime<T extends { day?: string | null, timeStart?: string | null }>(schedulesList: T[]): T[] {
  return [...schedulesList].sort((a, b) => {
    const dayA = DAY_ORDER_MAP[a.day || ''] || 99
    const dayB = DAY_ORDER_MAP[b.day || ''] || 99

    if (dayA !== dayB) {
      return dayA - dayB
    }

    return timeToMinutes(a.timeStart) - timeToMinutes(b.timeStart)
  })
}

/** holiday: libur nasional, leave: cuti bersama */
export type HolidayType = 'holiday' | 'leave'

export interface HolidayItem {
  date: string // YYYY-MM-DD
  name: string
  type: HolidayType
}

export interface HolidaySelect extends HolidayItem {
  id: number
  source: string | null // kosong bila ditambahkan atau diubah pengurus
  by: string // nama sumber atau nama pengurus
}

export interface HolidaySyncSelect {
  year: number
  changes: number
  syncedAt: string
  by: string
}

export interface HolidayOverview {
  source: { name: string, url: string }
  holidays: HolidaySelect[]
  lastSync: HolidaySyncSelect | null
}

/**
 * - added: ada di sumber, belum ada di sini
 * - changed: isinya berbeda dari sumber
 * - removed: dulu dari sumber, sekarang tidak ada lagi di sana
 */
export interface HolidayDifference {
  kind: 'added' | 'changed' | 'removed'
  date: string
  current: HolidaySelect | null
  incoming: HolidayItem | null
}

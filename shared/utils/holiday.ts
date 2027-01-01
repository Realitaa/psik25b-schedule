import type { HolidayItem } from '../types'

export function formatHolidayName(holiday: HolidayItem): string {
  return holiday.type === 'leave' ? `Cuti bersama ${holiday.name}` : holiday.name
}

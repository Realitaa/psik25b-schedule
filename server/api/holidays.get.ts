import type { HolidayItem } from '#shared/types'
import { fetchHolidays } from '../services/holiday.service'
import { AppException, ValidationException } from '../utils/exceptions'
import { defineApiHandler } from '../utils/handler'

const getHolidays = defineCachedFunction(fetchHolidays, {
  name: 'holidays',
  getKey: (year: number) => String(year),
  maxAge: 60 * 60 * 24
})

export default defineApiHandler(async (event): Promise<HolidayItem[]> => {
  const query = getQuery(event)
  const year = Number(query.year ?? new Date().getFullYear())
  const month = query.month === undefined ? null : Number(query.month)
  if (!Number.isInteger(year) || year < 2020 || year > 2100) throw new ValidationException('Tahun tidak valid')
  if (month !== null && (!Number.isInteger(month) || month < 1 || month > 12)) throw new ValidationException('Bulan tidak valid')

  let holidays: HolidayItem[]
  try {
    holidays = await getHolidays(year)
  } catch {
    throw new AppException('Data hari libur belum bisa dimuat', 502)
  }
  return month === null ? holidays : holidays.filter(h => Number(h.date.slice(5, 7)) === month)
})

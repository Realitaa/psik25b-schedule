import { describe, it, expect } from 'vitest'
import {
  sortSchedulesByDayAndTime,
  formatIndonesianDate,
  formatIndonesianDateTime,
  formatEventEndDate,
  formatYMDDate,
  timeToMinutes
} from '../../shared/utils/date'

describe('Date & Schedule Utilities', () => {
  describe('timeToMinutes', () => {
    it('should convert time string HH:mm to total minutes', () => {
      expect(timeToMinutes('08:00')).toBe(480)
      expect(timeToMinutes('10:30')).toBe(630)
      expect(timeToMinutes('00:00')).toBe(0)
    })

    it('should return 0 for empty or invalid input', () => {
      expect(timeToMinutes('')).toBe(0)
      expect(timeToMinutes(null)).toBe(0)
      expect(timeToMinutes(undefined)).toBe(0)
    })
  })

  describe('formatYMDDate', () => {
    it('should format date to YYYY-MM-DD', () => {
      const d = new Date(2026, 4, 15) // May 15, 2026
      expect(formatYMDDate(d)).toBe('2026-05-15')
    })
  })

  describe('formatIndonesianDate', () => {
    it('should format date with Indonesian locale in WIB', () => {
      const d = new Date('2026-05-15T03:30:00.000Z') // 10:30 WIB
      const formatted = formatIndonesianDate(d)
      expect(formatted).toContain('Mei')
      expect(formatted).toContain('2026')
    })

    it('should return empty string on invalid/empty input', () => {
      expect(formatIndonesianDate(null)).toBe('')
      expect(formatIndonesianDate('invalid-date')).toBe('')
    })
  })

  describe('formatIndonesianDateTime', () => {
    it('should format date and time with exact WIB hour and WIB suffix', () => {
      // 10:30 WIB = 03:30 UTC
      const isoWib1030 = '2026-08-29T03:30:00.000Z'
      const formatted = formatIndonesianDateTime(isoWib1030)
      expect(formatted).toContain('10:30')
      expect(formatted).toContain('WIB')
      expect(formatted).toContain('Agustus')
    })

    it('should return empty string on invalid date', () => {
      expect(formatIndonesianDateTime(null)).toBe('')
      expect(formatIndonesianDateTime('invalid-date')).toBe('')
    })
  })

  describe('formatEventEndDate', () => {
    it('should return fallback if dateStr is empty', () => {
      expect(formatEventEndDate(null)).toBe('Tanpa batas waktu (Permanen)')
      expect(formatEventEndDate('', 'Tidak ada')).toBe('Tidak ada')
    })

    it('should format ISO date correctly with WIB', () => {
      const iso = '2026-05-15T03:30:00.000Z' // 10:30 WIB
      const formatted = formatEventEndDate(iso)
      expect(formatted).toContain('10:30')
      expect(formatted).toContain('WIB')
    })
  })

  describe('sortSchedulesByDayAndTime', () => {
    it('should sort subjects by day of the week first, then by timeStart', () => {
      const list = [
        { name: 'Matkul Rabu', day: 'Rabu', timeStart: '08:00' },
        { name: 'Matkul Senin Siang', day: 'Senin', timeStart: '13:00' },
        { name: 'Matkul Senin Pagi', day: 'Senin', timeStart: '08:00' },
        { name: 'Matkul Jumat', day: 'Jumat', timeStart: '09:00' }
      ]

      const sorted = sortSchedulesByDayAndTime(list)
      expect(sorted[0]?.name).toBe('Matkul Senin Pagi')
      expect(sorted[1]?.name).toBe('Matkul Senin Siang')
      expect(sorted[2]?.name).toBe('Matkul Rabu')
      expect(sorted[3]?.name).toBe('Matkul Jumat')
    })
  })
})

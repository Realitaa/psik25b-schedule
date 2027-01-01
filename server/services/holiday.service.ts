import { z } from 'zod'
import type { HolidayItem } from '#shared/types'

// Libur nasional dan cuti bersama sesuai SKB 3 Menteri
const primarySchema = z.object({
  data: z.array(z.object({ date: z.iso.date(), name: z.string(), type: z.enum(['holiday', 'leave']) })).min(1)
})

// Cadangan: hanya libur nasional, tanpa cuti bersama
const fallbackSchema = z.array(z.object({ date: z.iso.date(), localName: z.string() })).min(1)

const TIMEOUT = 5000

async function fetchPrimary(year: number): Promise<HolidayItem[]> {
  const response = await $fetch<unknown>(`https://tanggalmerah.upset.dev/api/holidays?year=${year}`, { timeout: TIMEOUT })
  return primarySchema.parse(response).data.map(item => ({
    date: item.date,
    description: item.type === 'leave' ? `Cuti bersama ${item.name}` : item.name
  }))
}

async function fetchFallback(year: number): Promise<HolidayItem[]> {
  const response = await $fetch<unknown>(`https://date.nager.at/api/v3/PublicHolidays/${year}/ID`, { timeout: TIMEOUT })
  return fallbackSchema.parse(response).map(item => ({ date: item.date, description: item.localName }))
}

/** Melempar error bila kedua sumber gagal, supaya hasil kosong tidak ikut tersimpan di cache */
export async function fetchHolidays(year: number): Promise<HolidayItem[]> {
  try {
    return await fetchPrimary(year)
  } catch (err) {
    console.error('[Hari libur] Sumber utama gagal, memakai cadangan', err)
    return await fetchFallback(year)
  }
}

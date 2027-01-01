import { z } from 'zod'
import type { HolidayDifference, HolidayItem, HolidayOverview } from '#shared/types'
import { formatShortDate } from '#shared/utils/week'
import { holidayRepository, type HolidayRepository } from '../repositories/holiday.repository'
import { AppException, ConflictException, NotFoundException, ValidationException } from '../utils/exceptions'

// Libur nasional dan cuti bersama sesuai SKB 3 Menteri
export const HOLIDAY_SOURCE = {
  name: 'tanggalmerah.upset.dev',
  url: 'https://tanggalmerah.upset.dev/api/holidays'
}

const sourceSchema = z.object({
  data: z.array(z.object({ date: z.iso.date(), name: z.string().trim().min(1), type: z.enum(['holiday', 'leave']) }))
})

export async function fetchSourceHolidays(year: number): Promise<HolidayItem[]> {
  let items: HolidayItem[]
  try {
    const response = await $fetch<unknown>(`${HOLIDAY_SOURCE.url}?year=${year}`, { timeout: 8000 })
    items = sourceSchema.parse(response).data.filter(item => item.date.startsWith(`${year}-`))
  } catch (err) {
    console.error('[Hari libur] Sumber gagal', err)
    throw new AppException(`${HOLIDAY_SOURCE.name} belum bisa dihubungi. Hari libur yang tersimpan tidak berubah`, 502)
  }
  if (items.length === 0) throw new ValidationException(`${HOLIDAY_SOURCE.name} belum punya data ${year}`)

  // Dua hari libur bisa jatuh di tanggal yang sama
  const byDate = new Map<string, HolidayItem>()
  for (const { date, name, type } of items) {
    const same = byDate.get(date)
    byDate.set(date, same
      ? { date, name: `${same.name} dan ${name}`, type: same.type === 'holiday' ? 'holiday' : type }
      : { date, name, type })
  }
  return [...byDate.values()]
}

export class HolidayService {
  constructor(private readonly repo: HolidayRepository = holidayRepository) {}

  async getHolidays(): Promise<HolidayItem[]> {
    return await this.repo.findPublic()
  }

  async getOverview(): Promise<HolidayOverview> {
    const [holidays, lastSync] = await Promise.all([this.repo.findAll(), this.repo.findLastSync()])
    return { source: HOLIDAY_SOURCE, holidays, lastSync }
  }

  async createHoliday(dto: HolidayItem, authorId: number | null): Promise<void> {
    await this.assertDateFree(dto.date)
    await this.repo.create({ ...dto, source: null, authorId })
  }

  /** Setelah diubah, hari libur ini menjadi milik pengurus, bukan lagi dari sumber */
  async updateHoliday(id: number, dto: HolidayItem, authorId: number | null): Promise<void> {
    await this.assertExists(id)
    await this.assertDateFree(dto.date, id)
    await this.repo.update(id, { ...dto, source: null, authorId })
  }

  async deleteHoliday(id: number): Promise<void> {
    await this.assertExists(id)
    await this.repo.delete(id)
  }

  /** Membandingkan saja. Bila tidak ada bedanya, tercatat sebagai sudah sinkron. */
  async previewSync(year: number, authorId: number | null): Promise<HolidayDifference[]> {
    const differences = await this.compare(year)
    if (differences.length === 0) await this.saveSync(year, [], authorId)
    return differences
  }

  /** Menerapkan hanya tanggal yang dipilih. Isinya diambil ulang dari sumber, bukan dari browser. */
  async applySync(year: number, dates: string[], authorId: number | null): Promise<number> {
    const selected = (await this.compare(year)).filter(d => dates.includes(d.date))
    await this.saveSync(year, selected, authorId)
    return selected.length
  }

  private async compare(year: number): Promise<HolidayDifference[]> {
    const [incoming, all] = await Promise.all([fetchSourceHolidays(year), this.repo.findAll()])
    const current = new Map(all.filter(h => h.date.startsWith(`${year}-`)).map(h => [h.date, h]))
    const differences: HolidayDifference[] = []

    for (const item of incoming) {
      const existing = current.get(item.date) || null
      current.delete(item.date)
      if (existing && existing.name === item.name && existing.type === item.type) continue
      differences.push({ kind: existing ? 'changed' : 'added', date: item.date, current: existing, incoming: item })
    }
    // Yang ditambahkan pengurus memang tidak ada di sumber, jadi tidak dianggap perbedaan
    for (const existing of current.values()) {
      if (existing.source) differences.push({ kind: 'removed', date: existing.date, current: existing, incoming: null })
    }
    return differences.sort((a, b) => a.date.localeCompare(b.date))
  }

  private async saveSync(year: number, differences: HolidayDifference[], authorId: number | null): Promise<void> {
    await this.repo.applySync(differences, {
      year,
      source: HOLIDAY_SOURCE.name,
      changes: differences.length,
      authorId,
      syncedAt: new Date().toISOString()
    })
  }

  private async assertExists(id: number): Promise<void> {
    if (!(await this.repo.findAll()).some(h => h.id === id)) throw new NotFoundException('Hari libur tidak ditemukan')
  }

  private async assertDateFree(date: string, ignoreId?: number): Promise<void> {
    const existing = (await this.repo.findAll()).find(h => h.date === date && h.id !== ignoreId)
    if (existing) throw new ConflictException(`${formatShortDate(date)} sudah terisi ${existing.name}`)
  }
}

export const holidayService = new HolidayService()

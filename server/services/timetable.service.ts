import type {
  BlockSelect,
  ClassTimeInput,
  ClassTimeSelect,
  CreateBlockDTO,
  CreatePeriodsDTO,
  PermanentMoveDTO,
  SaveBlockDTO,
  SaveChangeDTO,
  ScheduleChangeSelect,
  SubjectPeriodSelect,
  TimeAndPlace,
  Timetable,
  UpdatePeriodDTO
} from '#shared/types'
import {
  applyChange,
  applyPermanentMove,
  findNewCollisions,
  formatClock,
  formatPlace,
  formatShortDate,
  getClassTimeRange,
  getDayName,
  isInRange,
  planPermanentMove
} from '#shared/utils/week'
import { academicYearRepository, type AcademicYearRepository } from '../repositories/academic-year.repository'
import { subjectRepository, type SubjectRepository } from '../repositories/subject.repository'
import { timetableRepository, type TimetableRepository } from '../repositories/timetable.repository'
import { ConflictException, NotFoundException, ValidationException } from '../utils/exceptions'

/** Kuliah daring tidak punya tempat, dan jam mulai harus sebelum jam selesai */
function cleanTime<T extends TimeAndPlace>(time: T): T {
  if (time.timeStart >= time.timeEnd) throw new ValidationException('Jam selesai harus setelah jam mulai')
  return {
    ...time,
    building: time.isOnline ? null : (time.building?.trim() || null),
    floor: time.isOnline ? null : (time.floor?.trim() || null),
    room: time.isOnline ? null : (time.room?.trim() || null)
  }
}

export class TimetableService {
  constructor(
    private readonly repo: TimetableRepository = timetableRepository,
    private readonly subjectRepo: SubjectRepository = subjectRepository,
    private readonly yearRepo: AcademicYearRepository = academicYearRepository
  ) {}

  async getTimetable(academicYearId: number | null | undefined): Promise<Timetable> {
    if (!academicYearId) return { blocks: [], subjects: [], periods: [], classTimes: [], changes: [] }
    const [blocks, subjects, periods, classTimes, changes] = await Promise.all([
      this.repo.findBlocks(academicYearId),
      this.subjectRepo.findAll(academicYearId),
      this.repo.findPeriods(academicYearId),
      this.repo.findClassTimes(academicYearId),
      this.repo.findChanges(academicYearId)
    ])
    return { blocks, subjects, periods, classTimes, changes }
  }

  // Blok
  async createBlock(dto: CreateBlockDTO): Promise<BlockSelect> {
    if (!await this.yearRepo.findById(dto.academicYearId)) throw new NotFoundException('Tahun ajaran tidak ditemukan')
    await this.assertBlockDates(dto.academicYearId, dto)
    const [created] = await this.repo.createBlocks([dto])
    return created!
  }

  async updateBlock(id: number, dto: SaveBlockDTO): Promise<BlockSelect> {
    const block = await this.repo.findBlockById(id)
    if (!block) throw new NotFoundException('Blok tidak ditemukan')
    await this.assertBlockDates(block.academicYearId, dto, id)
    await this.assertNoCollisions(block.academicYearId, timetable => ({
      ...timetable,
      blocks: timetable.blocks.map(b => b.id === id ? { ...b, ...dto } : b)
    }))
    return await this.repo.updateBlock(id, dto)
  }

  async deleteBlock(id: number): Promise<void> {
    if (!await this.repo.findBlockById(id)) throw new NotFoundException('Blok tidak ditemukan')
    if (await this.repo.isBlockUsed(id)) {
      throw new ConflictException('Blok ini masih punya mata kuliah. Pindahkan atau hapus dulu mata kuliahnya dari blok ini')
    }
    await this.repo.deleteBlock(id)
  }

  private async assertBlockDates(academicYearId: number, dto: SaveBlockDTO, ignoreId?: number): Promise<void> {
    if (dto.startDate > dto.endDate) throw new ValidationException('Tanggal selesai blok harus setelah tanggal mulai')
    const other = (await this.repo.findBlocks(academicYearId)).find(b =>
      b.id !== ignoreId && b.startDate && b.endDate && b.startDate <= dto.endDate && b.endDate >= dto.startDate
    )
    if (other) throw new ConflictException(`Tanggalnya bertumpuk dengan ${other.name}`)
  }

  // Masa kuliah
  async createPeriods(dto: CreatePeriodsDTO): Promise<SubjectPeriodSelect[]> {
    const subject = await this.subjectRepo.findById(dto.subjectId)
    if (!subject) throw new NotFoundException('Mata kuliah tidak ditemukan')

    const existing = await this.repo.findPeriodsBySubject(dto.subjectId)
    const blockIds = [...new Set(dto.blockIds)]
    for (const blockId of blockIds) {
      await this.assertBlockUsable(blockId, subject.academicYearId, existing)
    }

    const times = dto.times.map(cleanTime)
    await this.assertNoCollisions(subject.academicYearId, timetable => ({
      ...timetable,
      periods: [...timetable.periods, ...blockIds.map((blockId, i) => ({ id: -1 - i, subjectId: dto.subjectId, blockId, startDate: null, endDate: null }))],
      classTimes: [...timetable.classTimes, ...blockIds.flatMap((_, i) => times.map((time, j) => ({
        ...time, id: -1 - i * 1000 - j, subjectId: dto.subjectId, periodId: -1 - i, validFrom: null, validUntil: null
      })))]
    }))
    const created: SubjectPeriodSelect[] = []
    for (const blockId of blockIds) {
      const period = await this.repo.createPeriod({ subjectId: dto.subjectId, blockId })
      if (times.length > 0) await this.repo.createClassTimes(period, times)
      created.push(period)
    }
    return created
  }

  async updatePeriod(id: number, dto: UpdatePeriodDTO): Promise<SubjectPeriodSelect> {
    const period = await this.repo.findPeriodById(id)
    if (!period) throw new NotFoundException('Masa kuliah tidak ditemukan')

    const subject = await this.subjectRepo.findById(period.subjectId)
    if (dto.blockId !== period.blockId) {
      const others = (await this.repo.findPeriodsBySubject(period.subjectId)).filter(p => p.id !== id)
      await this.assertBlockUsable(dto.blockId, subject?.academicYearId ?? null, others)
    }

    const block = dto.blockId ? await this.repo.findBlockById(dto.blockId) : undefined
    const start = dto.startDate ?? block?.startDate
    const end = dto.endDate ?? block?.endDate
    if (start && end && start > end) throw new ValidationException('Tanggal selesai harus setelah tanggal mulai')
    await this.assertNoCollisions(subject?.academicYearId, timetable => ({
      ...timetable,
      periods: timetable.periods.map(p => p.id === id ? { ...p, ...dto } : p)
    }))
    return await this.repo.updatePeriod(id, dto)
  }

  async deletePeriod(id: number): Promise<void> {
    if (!await this.repo.findPeriodById(id)) throw new NotFoundException('Masa kuliah tidak ditemukan')
    await this.repo.deletePeriod(id)
  }

  private async assertBlockUsable(blockId: number | null, academicYearId: number | null, existing: SubjectPeriodSelect[]): Promise<void> {
    const block = blockId === null ? null : await this.repo.findBlockById(blockId)
    if (block === undefined || (block && block.academicYearId !== academicYearId)) throw new NotFoundException('Blok tidak ditemukan')
    if (block && (!block.startDate || !block.endDate)) throw new ValidationException(`Isi dulu tanggal ${block.name}`)
    if (existing.some(p => p.blockId === blockId)) {
      throw new ConflictException(`Mata kuliah ini sudah ada ${block ? `di ${block.name}` : 'sepanjang semester'}`)
    }
  }

  // Waktu kuliah
  async createClassTime(periodId: number, dto: ClassTimeInput): Promise<ClassTimeSelect> {
    const period = await this.repo.findPeriodById(periodId)
    if (!period) throw new NotFoundException('Masa kuliah tidak ditemukan')
    const time = cleanTime(dto)
    await this.assertNoCollisions(await this.getYearId(period.subjectId), timetable => ({
      ...timetable,
      classTimes: [...timetable.classTimes, { ...time, id: -1, subjectId: period.subjectId, periodId, validFrom: null, validUntil: null }]
    }))
    const [created] = await this.repo.createClassTimes(period, [time])
    return created!
  }

  /** Membetulkan data, berlaku untuk semua minggu */
  async updateClassTime(id: number, dto: ClassTimeInput): Promise<ClassTimeSelect> {
    const classTime = await this.getClassTime(id)
    if (dto.day !== classTime.day && (await this.repo.findChangesByClassTime(id)).length > 0) {
      throw new ConflictException('Hari tidak bisa dibetulkan karena ada pertemuan yang dipindah atau ditiadakan. Pakai "Pindah seterusnya"')
    }
    const time = cleanTime(dto)
    await this.assertNoCollisions(await this.getYearId(classTime.subjectId), timetable => ({
      ...timetable,
      classTimes: timetable.classTimes.map(c => c.id === id ? { ...c, ...time } : c)
    }))
    return await this.repo.updateClassTime(id, time)
  }

  async deleteClassTime(id: number): Promise<void> {
    await this.getClassTime(id)
    await this.repo.deleteClassTime(id)
  }

  async moveClassTimePermanently(id: number, dto: PermanentMoveDTO): Promise<void> {
    const classTime = await this.getClassTime(id)
    const { from, ...time } = dto
    const plan = planPermanentMove(classTime, await this.getRangeContext(classTime), from, cleanTime(time))
    if (!plan) throw new ValidationException('Masa kuliahnya sudah selesai di minggu itu')
    await this.assertNoCollisions(await this.getYearId(classTime.subjectId), timetable => applyPermanentMove(timetable, classTime, from, cleanTime(time)))

    const changes = await this.repo.findChangesByClassTime(id)
    await this.repo.savePermanentMove(plan.updated, plan.history, {
      past: changes.filter(c => c.originalDate! < plan.monday).map(c => c.id),
      dropped: changes.filter(c => c.originalDate! >= plan.monday).map(c => c.id)
    })
  }

  // Perubahan per pertemuan
  async saveChange(dto: SaveChangeDTO): Promise<ScheduleChangeSelect> {
    const change = await this.toChange(dto)
    await this.assertNoCollisions(await this.getYearId(change.subjectId), timetable => applyChange(timetable, change))
    return await this.repo.saveChange(change)
  }

  async deleteChange(id: number): Promise<void> {
    const change = await this.repo.findChangeById(id)
    if (!change) throw new NotFoundException('Perubahan tidak ditemukan')
    // Waktu aslinya bisa saja sudah dipakai kuliah lain
    await this.assertNoCollisions(await this.getYearId(change.subjectId), timetable => ({
      ...timetable,
      changes: timetable.changes.filter(c => c.id !== id)
    }))
    await this.repo.deleteChange(id)
  }

  private async toChange(dto: SaveChangeDTO): Promise<Omit<ScheduleChangeSelect, 'id'>> {
    if (dto.kind === 'extra') {
      if (!await this.subjectRepo.findById(dto.subjectId)) throw new NotFoundException('Mata kuliah tidak ditemukan')
      return { ...cleanTime(dto), scheduleId: null, originalDate: null }
    }

    const classTime = await this.getClassTime(dto.scheduleId)
    const range = getClassTimeRange(classTime, await this.getRangeContext(classTime))
    if (getDayName(dto.originalDate) !== classTime.day || !isInRange(dto.originalDate, range)) {
      throw new ValidationException(`Tidak ada pertemuan pada ${formatShortDate(dto.originalDate)}`)
    }
    if (dto.kind === 'cancelled') {
      const empty = { newDate: null, timeStart: null, timeEnd: null, isOnline: false, building: null, floor: null, room: null }
      return { ...dto, ...empty, subjectId: classTime.subjectId }
    }

    const time = cleanTime(dto)
    if (time.newDate === time.originalDate && time.timeStart === classTime.timeStart && time.timeEnd === classTime.timeEnd
      && time.isOnline === classTime.isOnline && formatPlace(time) === formatPlace(classTime)) {
      throw new ValidationException('Belum ada yang berubah dari jadwal biasanya')
    }
    return { ...time, subjectId: classTime.subjectId }
  }

  /** Dua kuliah tidak boleh di waktu yang sama. Tabrakan lama tidak menghalangi, supaya masih bisa dibereskan. */
  private async assertNoCollisions(academicYearId: number | null | undefined, apply: (timetable: Timetable) => Timetable): Promise<void> {
    const timetable = await this.getTimetable(academicYearId)
    const collisions = findNewCollisions(timetable, apply(timetable))
    const [first] = collisions
    if (!first) return
    const [a, b] = first.slots
    const more = collisions.length > 1 ? `, dan ${collisions.length - 1} pertemuan lain` : ''
    // Pesan status HTTP hanya boleh ASCII, jadi memakai tanda hubung biasa
    throw new ConflictException(
      `Bertabrakan: ${a.name} ${formatClock(a.timeStart)}-${formatClock(a.timeEnd)} dan ${b.name} ${formatClock(b.timeStart)}-${formatClock(b.timeEnd)} pada ${getDayName(first.date)}, ${formatShortDate(first.date)}${more}`
    )
  }

  private async getYearId(subjectId: number): Promise<number | null | undefined> {
    return (await this.subjectRepo.findById(subjectId))?.academicYearId
  }

  private async getClassTime(id: number): Promise<ClassTimeSelect> {
    const classTime = await this.repo.findClassTimeById(id)
    if (!classTime) throw new NotFoundException('Waktu kuliah tidak ditemukan')
    return classTime
  }

  private async getRangeContext(classTime: ClassTimeSelect): Promise<Pick<Timetable, 'blocks' | 'periods'>> {
    const period = classTime.periodId ? await this.repo.findPeriodById(classTime.periodId) : undefined
    const block = period?.blockId ? await this.repo.findBlockById(period.blockId) : undefined
    return { periods: period ? [period] : [], blocks: block ? [block] : [] }
  }
}

export const timetableService = new TimetableService()

import type {
  CreateSemesterDTO,
  SemesterOverview,
  SemesterSelect
} from '#shared/types'
import {
  semesterRepository,
  type SemesterRepository
} from '../repositories/semester.repository'
import { timetableRepository, type TimetableRepository } from '../repositories/timetable.repository'
import { ConflictException, NotFoundException } from '../utils/exceptions'

export class SemesterService {
  constructor(
    private readonly semesterRepo: SemesterRepository = semesterRepository,
    private readonly timetableRepo: TimetableRepository = timetableRepository
  ) {}

  async getSemesters(): Promise<SemesterOverview[]> {
    return await this.semesterRepo.findAll()
  }

  async getActiveSemester(): Promise<SemesterSelect | undefined> {
    return await this.semesterRepo.findActive()
  }

  async createSemester(dto: CreateSemesterDTO): Promise<SemesterSelect> {
    await this.assertNumberIsFree(dto.number)

    const created = await this.semesterRepo.create({
      number: dto.number,
      isActive: dto.isActive || false
    })

    // Satu semester terdiri dari dua blok, tanggalnya diisi pengurus
    await this.timetableRepo.createBlocks([
      { semesterId: created.id, name: 'Blok 1' },
      { semesterId: created.id, name: 'Blok 2' }
    ])

    if (dto.isActive) {
      await this.semesterRepo.setActive(created.id)
    }

    return created
  }

  async setActiveSemester(id: number | null): Promise<void> {
    if (id !== null) await this.getSemester(id)
    await this.semesterRepo.setActive(id)
  }

  async renumberSemester(id: number, number: number): Promise<SemesterSelect> {
    const semester = await this.getSemester(id)
    if (number !== semester.number) {
      await this.assertNumberIsFree(number)
      await this.semesterRepo.updateNumber(id, number)
    }
    return { ...semester, number }
  }

  /** Semua mata kuliah, jadwal, tugas, dan event di semester itu ikut terhapus */
  async deleteSemester(id: number): Promise<void> {
    const semester = await this.getSemester(id)
    if (semester.isActive) throw new ConflictException('Semester aktif tidak bisa dihapus. Pilih semester aktif yang lain dulu.')
    await this.semesterRepo.delete(id)
  }

  private async getSemester(id: number): Promise<SemesterSelect> {
    const semester = await this.semesterRepo.findById(id)
    if (!semester) throw new NotFoundException('Semester tidak ditemukan')
    return semester
  }

  private async assertNumberIsFree(number: number): Promise<void> {
    if (await this.semesterRepo.findByNumber(number)) throw new ConflictException(`Semester ${number} sudah ada`)
  }
}

export const semesterService = new SemesterService()

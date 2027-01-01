import type {
  SemesterSelect,
  CreateSemesterDTO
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

  async getSemesters(): Promise<SemesterSelect[]> {
    return await this.semesterRepo.findAll()
  }

  async getActiveSemester(): Promise<SemesterSelect | undefined> {
    return await this.semesterRepo.findActive()
  }

  async createSemester(dto: CreateSemesterDTO): Promise<SemesterSelect> {
    const existing = await this.semesterRepo.findByNumber(dto.number)
    if (existing) {
      throw new ConflictException(`Semester ${dto.number} sudah ada`)
    }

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
    if (id !== null) {
      const semester = await this.semesterRepo.findById(id)
      if (!semester) throw new NotFoundException('Semester tidak ditemukan')
    }
    await this.semesterRepo.setActive(id)
  }
}

export const semesterService = new SemesterService()

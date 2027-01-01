import type { CreateEventDTO, EventSelect, UpdateEventDTO } from '#shared/types'
import { eventRepository, type EventRepository } from '../repositories/event.repository'
import { subjectRepository, type SubjectRepository } from '../repositories/subject.repository'
import { NotFoundException, ValidationException } from '../utils/exceptions'

type Dates = Required<Pick<CreateEventDTO, 'kind' | 'endDate' | 'eventDate' | 'timeStart' | 'timeEnd' | 'place'>>

/** Event punya tanggal, jam, dan tempat. Tugas dan info hanya punya batas waktu. */
function cleanDates(dto: Dates): Dates {
  if (dto.kind !== 'event') {
    return { kind: dto.kind, endDate: dto.endDate, eventDate: null, timeStart: null, timeEnd: null, place: null }
  }
  if (!dto.eventDate) throw new ValidationException('Tanggal event wajib diisi')
  if (dto.timeEnd && !dto.timeStart) throw new ValidationException('Isi juga jam mulainya')
  if (dto.timeStart && dto.timeEnd && dto.timeStart >= dto.timeEnd) throw new ValidationException('Jam selesai harus setelah jam mulai')
  return { ...dto, endDate: null, place: dto.place?.trim() || null }
}

export class EventService {
  constructor(
    private readonly eventRepo: EventRepository = eventRepository,
    private readonly subjectRepo: SubjectRepository = subjectRepository
  ) {}

  async getEvents(academicYearId?: number): Promise<EventSelect[]> {
    return await this.eventRepo.findAll(academicYearId)
  }

  async getEventById(id: number): Promise<EventSelect> {
    const ev = await this.eventRepo.findById(id)
    if (!ev) throw new NotFoundException('Tugas atau event tidak ditemukan')
    return ev
  }

  async createEvent(dto: CreateEventDTO): Promise<EventSelect> {
    await this.assertSubject(dto.subjectId)
    return await this.eventRepo.create({
      ...dto,
      ...cleanDates({
        kind: dto.kind,
        endDate: dto.endDate ?? null,
        eventDate: dto.eventDate ?? null,
        timeStart: dto.timeStart ?? null,
        timeEnd: dto.timeEnd ?? null,
        place: dto.place ?? null
      })
    })
  }

  async updateEvent(id: number, dto: UpdateEventDTO): Promise<EventSelect> {
    const existing = await this.getEventById(id)
    if (dto.subjectId !== undefined) await this.assertSubject(dto.subjectId)
    const merged = { ...existing, ...dto }
    const updated = await this.eventRepo.update(id, {
      ...dto,
      ...cleanDates({
        kind: merged.kind,
        endDate: merged.endDate ?? null,
        eventDate: merged.eventDate ?? null,
        timeStart: merged.timeStart ?? null,
        timeEnd: merged.timeEnd ?? null,
        place: merged.place ?? null
      })
    })
    return updated!
  }

  async deleteEvent(id: number): Promise<void> {
    await this.getEventById(id)
    await this.eventRepo.delete(id)
  }

  private async assertSubject(id: number): Promise<void> {
    if (!await this.subjectRepo.findById(id)) throw new NotFoundException('Mata kuliah tidak ditemukan')
  }
}

export const eventService = new EventService()

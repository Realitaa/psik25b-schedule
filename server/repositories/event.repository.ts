import { eq, getTableColumns } from 'drizzle-orm'
import { eventPresets, events, subjects, users, type EventInsert } from '../db/schema'
import type { EventSelect } from '#shared/types'

const author = { id: users.id, name: users.name, username: users.username }
const subject = { id: subjects.id, name: subjects.name }

export class EventRepository {
  /** Tanpa rincian (description), karena bisa berisi gambar sampai 1,9 MB */
  async findAll(academicYearId?: number): Promise<EventSelect[]> {
    const { description: _description, ...columns } = getTableColumns(events)
    const rows = await db.select({ event: columns, author, preset: eventPresets, subject })
      .from(events)
      .innerJoin(subjects, eq(events.subjectId, subjects.id))
      .leftJoin(users, eq(events.authorId, users.id))
      .leftJoin(eventPresets, eq(events.presetId, eventPresets.id))
      .where(academicYearId ? eq(subjects.academicYearId, academicYearId) : undefined)
      .all()
    return rows.map(({ event, ...rest }) => ({ ...event, description: null, ...rest }))
  }

  async findById(id: number): Promise<EventSelect | undefined> {
    const row = await db.select({ event: events, author, preset: eventPresets, subject })
      .from(events)
      .innerJoin(subjects, eq(events.subjectId, subjects.id))
      .leftJoin(users, eq(events.authorId, users.id))
      .leftJoin(eventPresets, eq(events.presetId, eventPresets.id))
      .where(eq(events.id, id))
      .get()
    if (!row) return undefined
    const { event, ...rest } = row
    return { ...event, ...rest }
  }

  async create(data: EventInsert): Promise<EventSelect> {
    const created = await db.insert(events).values(data).returning({ id: events.id }).get()
    return (await this.findById(created.id))!
  }

  async update(id: number, data: Partial<EventInsert>): Promise<EventSelect | undefined> {
    await db.update(events).set(data).where(eq(events.id, id)).run()
    return await this.findById(id)
  }

  async delete(id: number): Promise<void> {
    await db.delete(events).where(eq(events.id, id)).run()
  }
}

export const eventRepository = new EventRepository()

import { eq, getTableColumns, like } from 'drizzle-orm'
import { events, subjects, users, type EventInsert } from '../db/schema'
import type { EventSelect } from '#shared/types'

const author = { id: users.id, name: users.name, username: users.username }
const subject = { id: subjects.id, name: subjects.name }

export class EventRepository {
  /** Tanpa rincian (description), karena bisa sangat panjang */
  async findAll(semesterId?: number): Promise<EventSelect[]> {
    const { description: _description, ...columns } = getTableColumns(events)
    const rows = await db.select({ event: columns, author, subject })
      .from(events)
      .innerJoin(subjects, eq(events.subjectId, subjects.id))
      .leftJoin(users, eq(events.authorId, users.id))
      .where(semesterId ? eq(subjects.semesterId, semesterId) : undefined)
      .all()
    return rows.map(({ event, ...rest }) => ({ ...event, description: null, ...rest }))
  }

  async findById(id: number): Promise<EventSelect | undefined> {
    const row = await db.select({ event: events, author, subject })
      .from(events)
      .innerJoin(subjects, eq(events.subjectId, subjects.id))
      .leftJoin(users, eq(events.authorId, users.id))
      .where(eq(events.id, id))
      .get()
    if (!row) return undefined
    const { event, ...rest } = row
    return { ...event, ...rest }
  }

  /** Rincian yang memuat gambar dari R2 */
  async findDescriptionsWithMedia(): Promise<string[]> {
    const rows = await db.select({ description: events.description }).from(events).where(like(events.description, '%/media/%')).all()
    return rows.map(row => row.description!)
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

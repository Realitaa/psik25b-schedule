import { countDistinct, desc, eq, getTableColumns } from 'drizzle-orm'
import { events, semesters, subjects, type SemesterInsert } from '../db/schema'
import type { SemesterOverview, SemesterSelect } from '#shared/types'

export class SemesterRepository {
  /** Dari semester terbaru */
  async findAll(): Promise<SemesterOverview[]> {
    return await db
      .select({ ...getTableColumns(semesters), subjectCount: countDistinct(subjects.id), eventCount: countDistinct(events.id) })
      .from(semesters)
      .leftJoin(subjects, eq(subjects.semesterId, semesters.id))
      .leftJoin(events, eq(events.subjectId, subjects.id))
      .groupBy(semesters.id)
      .orderBy(desc(semesters.number))
      .all()
  }

  async findById(id: number): Promise<SemesterSelect | undefined> {
    return await db.select().from(semesters).where(eq(semesters.id, id)).get()
  }

  async findActive(): Promise<SemesterSelect | undefined> {
    return await db.select().from(semesters).where(eq(semesters.isActive, true)).get()
  }

  async findByNumber(number: number): Promise<SemesterSelect | undefined> {
    return await db.select().from(semesters).where(eq(semesters.number, number)).get()
  }

  async create(data: SemesterInsert): Promise<SemesterSelect> {
    return await db.insert(semesters).values(data).returning().get()
  }

  async updateNumber(id: number, number: number): Promise<void> {
    await db.update(semesters).set({ number }).where(eq(semesters.id, id)).run()
  }

  /** Mata kuliah dihapus lebih dulu, karena blok yang masih dipakai tidak bisa dihapus */
  async delete(id: number): Promise<void> {
    await db.batch([
      db.delete(subjects).where(eq(subjects.semesterId, id)),
      db.delete(semesters).where(eq(semesters.id, id))
    ])
  }

  async setActive(id: number | null): Promise<void> {
    // Reset all to false first
    await db.update(semesters).set({ isActive: false }).run()
    if (id !== null) {
      await db.update(semesters).set({ isActive: true }).where(eq(semesters.id, id)).run()
    }
  }
}

export const semesterRepository = new SemesterRepository()

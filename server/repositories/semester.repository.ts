import { desc, eq } from 'drizzle-orm'
import { semesters, type SemesterInsert } from '../db/schema'
import type { SemesterSelect } from '#shared/types'

export class SemesterRepository {
  /** Dari semester terbaru */
  async findAll(): Promise<SemesterSelect[]> {
    return await db.select().from(semesters).orderBy(desc(semesters.number)).all()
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

  async setActive(id: number | null): Promise<void> {
    // Reset all to false first
    await db.update(semesters).set({ isActive: false }).run()
    if (id !== null) {
      await db.update(semesters).set({ isActive: true }).where(eq(semesters.id, id)).run()
    }
  }
}

export const semesterRepository = new SemesterRepository()

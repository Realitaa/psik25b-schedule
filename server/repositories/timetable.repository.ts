import { and, eq, getTableColumns } from 'drizzle-orm'
import {
  blocks,
  scheduleChanges,
  schedules,
  subjectPeriods,
  subjects,
  type BlockInsert,
  type ScheduleChangeInsert,
  type SubjectPeriodInsert
} from '../db/schema'
import type {
  BlockSelect,
  ClassTimeInput,
  ClassTimeSelect,
  ScheduleChangeSelect,
  SubjectPeriodSelect
} from '#shared/types'

const classTimeColumns = {
  id: schedules.id,
  subjectId: schedules.subjectId,
  periodId: schedules.periodId,
  day: schedules.day,
  timeStart: schedules.timeStart,
  timeEnd: schedules.timeEnd,
  isOnline: schedules.isOnline,
  building: schedules.building,
  floor: schedules.floor,
  room: schedules.room,
  validFrom: schedules.validFrom,
  validUntil: schedules.validUntil
}

// Baris selain 'regular' adalah peninggalan model lama dan sudah disalin ke schedule_changes
const isClassTime = eq(schedules.type, 'regular')

export class TimetableRepository {
  // Blok
  async findBlocks(academicYearId: number): Promise<BlockSelect[]> {
    return await db.select().from(blocks).where(eq(blocks.academicYearId, academicYearId)).orderBy(blocks.startDate, blocks.id).all()
  }

  async findBlockById(id: number): Promise<BlockSelect | undefined> {
    return await db.select().from(blocks).where(eq(blocks.id, id)).get()
  }

  async createBlocks(data: BlockInsert[]): Promise<BlockSelect[]> {
    return await db.insert(blocks).values(data).returning().all()
  }

  async updateBlock(id: number, data: Partial<BlockInsert>): Promise<BlockSelect> {
    return await db.update(blocks).set(data).where(eq(blocks.id, id)).returning().get()
  }

  async deleteBlock(id: number): Promise<void> {
    await db.delete(blocks).where(eq(blocks.id, id)).run()
  }

  async isBlockUsed(id: number): Promise<boolean> {
    return Boolean(await db.select({ id: subjectPeriods.id }).from(subjectPeriods).where(eq(subjectPeriods.blockId, id)).get())
  }

  // Masa kuliah
  async findPeriods(academicYearId: number): Promise<SubjectPeriodSelect[]> {
    return await db.select(getTableColumns(subjectPeriods)).from(subjectPeriods)
      .innerJoin(subjects, eq(subjectPeriods.subjectId, subjects.id))
      .where(eq(subjects.academicYearId, academicYearId)).all()
  }

  async findPeriodsBySubject(subjectId: number): Promise<SubjectPeriodSelect[]> {
    return await db.select().from(subjectPeriods).where(eq(subjectPeriods.subjectId, subjectId)).all()
  }

  async findPeriodById(id: number): Promise<SubjectPeriodSelect | undefined> {
    return await db.select().from(subjectPeriods).where(eq(subjectPeriods.id, id)).get()
  }

  async createPeriod(data: SubjectPeriodInsert): Promise<SubjectPeriodSelect> {
    return await db.insert(subjectPeriods).values(data).returning().get()
  }

  async updatePeriod(id: number, data: Partial<SubjectPeriodInsert>): Promise<SubjectPeriodSelect> {
    return await db.update(subjectPeriods).set(data).where(eq(subjectPeriods.id, id)).returning().get()
  }

  async deletePeriod(id: number): Promise<void> {
    await db.delete(subjectPeriods).where(eq(subjectPeriods.id, id)).run()
  }

  // Waktu kuliah
  async findClassTimes(academicYearId: number): Promise<ClassTimeSelect[]> {
    return await db.select(classTimeColumns).from(schedules)
      .innerJoin(subjects, eq(schedules.subjectId, subjects.id))
      .where(and(eq(subjects.academicYearId, academicYearId), isClassTime)).all()
  }

  async findClassTimeById(id: number): Promise<ClassTimeSelect | undefined> {
    return await db.select(classTimeColumns).from(schedules).where(and(eq(schedules.id, id), isClassTime)).get()
  }

  async createClassTimes(period: SubjectPeriodSelect, times: ClassTimeInput[]): Promise<ClassTimeSelect[]> {
    return await db.insert(schedules)
      .values(times.map(time => ({ ...time, subjectId: period.subjectId, periodId: period.id })))
      .returning(classTimeColumns).all()
  }

  async updateClassTime(id: number, data: ClassTimeInput): Promise<ClassTimeSelect> {
    return await db.update(schedules).set(data).where(eq(schedules.id, id)).returning(classTimeColumns).get()
  }

  async deleteClassTime(id: number): Promise<void> {
    await db.delete(schedules).where(eq(schedules.id, id)).run()
  }

  /** Menyimpan pindah permanen: baris lama jadi jadwal baru, salinannya menyimpan minggu yang lewat */
  async savePermanentMove(updated: ClassTimeSelect, history: ClassTimeSelect | null, changes: { past: number[], dropped: number[] }): Promise<void> {
    let historyId: number | null = null
    if (history) {
      const { id: _id, ...values } = history
      const created = await db.insert(schedules).values(values).returning({ id: schedules.id }).get()
      historyId = created.id
    }

    const { id, ...values } = updated
    await db.batch([
      db.update(schedules).set(values).where(eq(schedules.id, id)),
      ...(historyId === null
        ? []
        : changes.past.map(changeId => db.update(scheduleChanges).set({ scheduleId: historyId }).where(eq(scheduleChanges.id, changeId)))),
      ...changes.dropped.map(changeId => db.delete(scheduleChanges).where(eq(scheduleChanges.id, changeId)))
    ])
  }

  // Perubahan per pertemuan
  async findChanges(academicYearId: number): Promise<ScheduleChangeSelect[]> {
    return await db.select(getTableColumns(scheduleChanges)).from(scheduleChanges)
      .innerJoin(subjects, eq(scheduleChanges.subjectId, subjects.id))
      .where(eq(subjects.academicYearId, academicYearId)).all()
  }

  async findChangesByClassTime(scheduleId: number): Promise<ScheduleChangeSelect[]> {
    return await db.select().from(scheduleChanges).where(eq(scheduleChanges.scheduleId, scheduleId)).all()
  }

  async findChangeById(id: number): Promise<ScheduleChangeSelect | undefined> {
    return await db.select().from(scheduleChanges).where(eq(scheduleChanges.id, id)).get()
  }

  /** Satu pertemuan hanya punya satu perubahan, jadi yang lama ditimpa */
  async saveChange(data: ScheduleChangeInsert): Promise<ScheduleChangeSelect> {
    return await db.insert(scheduleChanges).values(data).onConflictDoUpdate({
      target: [scheduleChanges.scheduleId, scheduleChanges.originalDate],
      set: data
    }).returning().get()
  }

  async deleteChange(id: number): Promise<void> {
    await db.delete(scheduleChanges).where(eq(scheduleChanges.id, id)).run()
  }
}

export const timetableRepository = new TimetableRepository()

import { asc, desc, eq } from 'drizzle-orm'
import { holidays, holidaySyncs, users, type HolidayInsert, type HolidaySyncInsert } from '../db/schema'
import type { HolidayDifference, HolidayItem, HolidaySelect, HolidaySyncSelect } from '#shared/types'

// id harus pertama: Drizzle menganggap seluruh baris join kosong bila kolom pertamanya null
const author = { id: users.id, name: users.name, username: users.username }
const nameOf = (user: { name: string | null, username: string } | null) => user ? user.name || user.username : 'Pengurus'

export class HolidayRepository {
  async findAll(): Promise<HolidaySelect[]> {
    const rows = await db.select({ holiday: holidays, author }).from(holidays)
      .leftJoin(users, eq(holidays.authorId, users.id)).orderBy(asc(holidays.date)).all()
    return rows.map(({ holiday: { id, date, name, type, source }, author }) => ({
      id, date, name, type, source, by: source || nameOf(author)
    }))
  }

  async findPublic(): Promise<HolidayItem[]> {
    return await db.select({ date: holidays.date, name: holidays.name, type: holidays.type }).from(holidays)
      .orderBy(asc(holidays.date)).all()
  }

  async findLastSync(): Promise<HolidaySyncSelect | null> {
    const row = await db.select({ sync: holidaySyncs, author }).from(holidaySyncs)
      .leftJoin(users, eq(holidaySyncs.authorId, users.id)).orderBy(desc(holidaySyncs.id)).limit(1).get()
    return row ? { year: row.sync.year, changes: row.sync.changes, syncedAt: row.sync.syncedAt, by: nameOf(row.author) } : null
  }

  async create(data: HolidayInsert): Promise<void> {
    await db.insert(holidays).values(data).run()
  }

  async update(id: number, data: Partial<HolidayInsert>): Promise<void> {
    await db.update(holidays).set(data).where(eq(holidays.id, id)).run()
  }

  async delete(id: number): Promise<void> {
    await db.delete(holidays).where(eq(holidays.id, id)).run()
  }

  /** Perubahan dan catatannya disimpan sekaligus, atau tidak sama sekali */
  async applySync(differences: HolidayDifference[], sync: HolidaySyncInsert): Promise<void> {
    await db.batch([
      db.insert(holidaySyncs).values(sync),
      ...differences.map(({ current, incoming }) => {
        if (!incoming) return db.delete(holidays).where(eq(holidays.id, current!.id))
        const values = { ...incoming, source: sync.source, authorId: null }
        return current
          ? db.update(holidays).set(values).where(eq(holidays.id, current.id))
          : db.insert(holidays).values(values)
      })
    ])
  }
}

export const holidayRepository = new HolidayRepository()

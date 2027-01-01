import { eq, lte, sql } from 'drizzle-orm'
import { loginAttempts } from '../db/schema'

export class LoginAttemptRepository {
  /** Mencatat satu percobaan dan mengembalikan jumlahnya di jendela waktu ini */
  async add(key: string, now: number, windowMs: number): Promise<number> {
    const isOver = sql`${loginAttempts.resetAt} <= ${now}`
    const row = await db.insert(loginAttempts).values({ key, count: 1, resetAt: now + windowMs })
      .onConflictDoUpdate({
        target: loginAttempts.key,
        set: {
          count: sql`case when ${isOver} then 1 else ${loginAttempts.count} + 1 end`,
          resetAt: sql`case when ${isOver} then ${now + windowMs} else ${loginAttempts.resetAt} end`
        }
      })
      .returning({ count: loginAttempts.count }).get()
    return row.count
  }

  async clear(key: string): Promise<void> {
    await db.delete(loginAttempts).where(eq(loginAttempts.key, key)).run()
  }

  async deleteExpired(now: number): Promise<void> {
    await db.delete(loginAttempts).where(lte(loginAttempts.resetAt, now)).run()
  }
}

export const loginAttemptRepository = new LoginAttemptRepository()

import { eq } from 'drizzle-orm'
import { users, type UserSelect } from '../db/schema'

export class UserRepository {
  async findByUsername(username: string): Promise<UserSelect | undefined> {
    return await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .get()
  }

  async findById(id: number): Promise<UserSelect | undefined> {
    return await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .get()
  }

  async updatePassword(id: number, password: string): Promise<void> {
    await db.update(users).set({ password }).where(eq(users.id, id)).run()
  }
}

export const userRepository = new UserRepository()

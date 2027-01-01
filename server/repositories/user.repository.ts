import { and, asc, eq, like, sql } from 'drizzle-orm'
import { users, type UserSelect } from '../db/schema'
import type { AdminSelect } from '#shared/types'

const publicColumns = {
  id: users.id,
  username: users.username,
  name: users.name,
  role: users.role,
  createdAt: users.createdAt
}

export class UserRepository {
  async findByUsername(username: string): Promise<UserSelect | undefined> {
    return await db.select().from(users).where(sql`lower(${users.username}) = lower(${username.trim()})`).get()
  }

  async findById(id: number): Promise<UserSelect | undefined> {
    return await db.select().from(users).where(eq(users.id, id)).get()
  }

  /** Tanpa password */
  async findAll(): Promise<AdminSelect[]> {
    return await db.select(publicColumns).from(users).orderBy(asc(users.id)).all()
  }

  /** Huruf besar dan kecil dianggap sama, supaya tidak ada dua username yang mirip */
  async isUsernameTaken(username: string): Promise<boolean> {
    return Boolean(await db.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).get())
  }

  /** Akun dari sebelum kunci login dipakai tidak bisa masuk lagi, jadi tidak dihitung */
  async hasUsableSuperadmin(): Promise<boolean> {
    return Boolean(await db.select({ id: users.id }).from(users)
      .where(and(eq(users.role, 'superadmin'), like(users.password, 'v1$%'))).limit(1).get())
  }

  async saveSuperadmin(data: Pick<UserSelect, 'username' | 'name' | 'password'>): Promise<UserSelect> {
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.role, 'superadmin')).limit(1).get()
    return existing
      ? await db.update(users).set({ ...data, sessionVersion: sql`${users.sessionVersion} + 1` }).where(eq(users.id, existing.id)).returning().get()
      : await db.insert(users).values({ ...data, role: 'superadmin' }).returning().get()
  }

  async createAdmin(data: { name: string, username: string, password: string }): Promise<AdminSelect> {
    return await db.insert(users).values({ ...data, role: 'admin' }).returning(publicColumns).get()
  }

  async updateName(id: number, name: string): Promise<UserSelect | undefined> {
    return await db.update(users).set({ name }).where(eq(users.id, id)).returning().get()
  }

  /** Semua sesi yang sudah ada ikut tidak berlaku */
  async updatePassword(id: number, password: string): Promise<UserSelect | undefined> {
    return await db.update(users).set({ password, sessionVersion: sql`${users.sessionVersion} + 1` })
      .where(eq(users.id, id)).returning().get()
  }

  /** Superadmin tidak pernah terhapus, apa pun yang memanggilnya */
  async deleteAdmin(id: number): Promise<void> {
    await db.delete(users).where(and(eq(users.id, id), eq(users.role, 'admin'))).run()
  }
}

export const userRepository = new UserRepository()

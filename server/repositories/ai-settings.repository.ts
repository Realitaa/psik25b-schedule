import { aiSettings, type AiSettingsRow } from '../db/schema'

const ID = 1

export class AiSettingsRepository {
  async find(): Promise<AiSettingsRow | undefined> {
    return await db.select().from(aiSettings).get()
  }

  async save(data: Omit<AiSettingsRow, 'id'>): Promise<void> {
    await db.insert(aiSettings).values({ id: ID, ...data }).onConflictDoUpdate({ target: aiSettings.id, set: data }).run()
  }

  async delete(): Promise<void> {
    await db.delete(aiSettings).run()
  }
}

export const aiSettingsRepository = new AiSettingsRepository()

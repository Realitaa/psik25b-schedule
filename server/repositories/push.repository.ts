import { and, eq, inArray, like, lte, sql } from 'drizzle-orm'
import { pushDeliveries, pushDevices, pushMessages, type PushMessageInsert } from '../db/schema'
import type { PushPayload, SavePushDeviceDTO } from '#shared/types'

export interface ClaimedDelivery {
  id: number
  attempts: number
  deviceId: number
  fid: string
  payload: PushPayload
  expiresAt: number
}

export class PushRepository {
  async saveDevice({ fid, topics }: SavePushDeviceDTO, now: number): Promise<void> {
    await db.insert(pushDevices).values({ fid, topics, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({ target: pushDevices.fid, set: { topics, updatedAt: now } }).run()
  }

  async deleteDevice(fid: string): Promise<void> {
    await db.delete(pushDevices).where(eq(pushDevices.fid, fid)).run()
  }

  /** Menyimpan pesan dan antreannya sekaligus. Pesan dengan dedupeKey yang sudah ada diabaikan. */
  async queue(message: PushMessageInsert): Promise<void> {
    await db.batch([
      db.insert(pushMessages).values(message).onConflictDoNothing(),
      // Hanya pesan yang baru dibuat di sini yang cocok dengan createdAt dan belum punya antrean
      db.insert(pushDeliveries).select(sql`
        select null, m.id, d.id, 0, ${message.createdAt}
        from ${pushMessages} m join ${pushDevices} d
          on exists (select 1 from json_each(d.topics) where value = m.topic)
        where m.dedupe_key = ${message.dedupeKey} and m.created_at = ${message.createdAt}
      `).onConflictDoNothing()
    ])
  }

  async hasMessage(dedupePrefix: string): Promise<boolean> {
    return Boolean(await db.select({ id: pushMessages.id }).from(pushMessages)
      .where(like(pushMessages.dedupeKey, `${dedupePrefix}%`)).limit(1).get())
  }

  async findKnownKeys(keys: string[]): Promise<Set<string>> {
    if (keys.length === 0) return new Set()
    const rows = await db.select({ key: pushMessages.dedupeKey }).from(pushMessages).where(inArray(pushMessages.dedupeKey, keys)).all()
    return new Set(rows.map(row => row.key))
  }

  /** Mengambil antrean sambil menguncinya sampai `leaseUntil`, supaya proses lain tidak mengirim baris yang sama */
  async claim(now: number, leaseUntil: number, limit: number): Promise<ClaimedDelivery[]> {
    const claimed = await db.update(pushDeliveries)
      .set({ attempts: sql`${pushDeliveries.attempts} + 1`, nextAttemptAt: leaseUntil })
      .where(sql`${pushDeliveries.id} in (
        select q.id from ${pushDeliveries} q join ${pushMessages} m on m.id = q.message_id
        where q.next_attempt_at <= ${now} and m.expires_at > ${now}
        order by m.expires_at, q.id limit ${limit}
      )`)
      .returning({ id: pushDeliveries.id }).all()
    if (claimed.length === 0) return []

    const rows = await db.select({
      id: pushDeliveries.id,
      attempts: pushDeliveries.attempts,
      deviceId: pushDeliveries.deviceId,
      fid: pushDevices.fid,
      message: pushMessages
    }).from(pushDeliveries)
      .innerJoin(pushDevices, eq(pushDevices.id, pushDeliveries.deviceId))
      .innerJoin(pushMessages, eq(pushMessages.id, pushDeliveries.messageId))
      .where(inArray(pushDeliveries.id, claimed.map(row => row.id))).all()
    return rows.map(({ message, ...row }) => ({
      ...row,
      expiresAt: message.expiresAt,
      payload: { title: message.title, body: message.body, url: message.url, tag: `pesan-${message.id}` }
    }))
  }

  async finish(ids: number[]): Promise<void> {
    if (ids.length) await db.delete(pushDeliveries).where(inArray(pushDeliveries.id, ids)).run()
  }

  /** Jeda 2, 4, 8, lalu 16 menit */
  async retryLater(ids: number[], now: number): Promise<void> {
    if (!ids.length) return
    await db.update(pushDeliveries).set({ nextAttemptAt: sql`${now} + 60000 * (1 << ${pushDeliveries.attempts})` })
      .where(inArray(pushDeliveries.id, ids)).run()
  }

  async deleteDevices(ids: number[]): Promise<void> {
    if (ids.length) await db.delete(pushDevices).where(inArray(pushDevices.id, ids)).run()
  }

  async cleanUp(now: number, keepMessagesSince: number): Promise<void> {
    await db.batch([
      db.delete(pushDeliveries).where(sql`${pushDeliveries.messageId} in (select id from ${pushMessages} where expires_at <= ${now})`),
      db.delete(pushMessages).where(and(lte(pushMessages.expiresAt, now), lte(pushMessages.createdAt, keepMessagesSince)))
    ])
  }
}

export const pushRepository = new PushRepository()

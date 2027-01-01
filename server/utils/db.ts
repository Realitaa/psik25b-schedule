import type { DrizzleD1Database } from 'drizzle-orm/d1'
import { drizzle } from 'drizzle-orm/d1'
import * as schema from '../db/schema'

/** Di luar request, misalnya di cron, Nitro menaruh binding Workers di globalThis.__env__ */
function getScheduledDb(): DrizzleD1Database<typeof schema> {
  const d1 = (globalThis as { __env__?: { DB?: Parameters<typeof drizzle>[0] } }).__env__?.DB
  if (!d1) throw new Error('H3Event context not found. Accessing db outside of request handler?')
  return drizzle(d1, { schema }) as DrizzleD1Database<typeof schema>
}

function getEvent() {
  try {
    return useEvent()
  } catch {
    return undefined
  }
}

export const db = new Proxy({} as unknown as DrizzleD1Database<typeof schema>, {
  get(target, prop, receiver) {
    const event = getEvent()
    if (!event) return Reflect.get(getScheduledDb(), prop, receiver)
    if (!event.context._db) {
      const d1 = event.context.cloudflare?.env?.DB
      if (!d1) {
        throw new Error('Cloudflare D1 DB binding "DB" not found in event context.')
      }
      event.context._db = drizzle(d1, { schema })
    }
    return Reflect.get(event.context._db, prop, receiver)
  }
}) as DrizzleD1Database<typeof schema>

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest'
import type { H3Event } from 'h3'

const requireUser = vi.hoisted(() => vi.fn())
vi.mock('../../server/utils/auth', () => ({ requireUser }))

describe('require-login middleware', () => {
  let handler: (event: H3Event) => Promise<void>

  beforeAll(async () => {
    vi.stubGlobal('defineEventHandler', (fn: unknown) => fn)
    vi.stubGlobal('getRequestURL', (event: { path: string }) => new URL(event.path, 'http://localhost'))
    handler = (await import('../../server/middleware/require-login')).default as unknown as typeof handler
  })
  beforeEach(() => requireUser.mockClear())
  afterAll(() => vi.unstubAllGlobals())

  const needsLogin = async (method: string, path: string) => {
    await handler({ method, path } as unknown as H3Event)
    return requireUser.mock.calls.length > 0
  }

  it.each([['POST', '/api/changes'], ['PUT', '/api/subjects/1'], ['DELETE', '/api/events/1?x=/api/auth/login'], ['POST', '/api/account/delete'], ['POST', '/api/admins']])('guards %s %s', async (method, path) => {
    expect(await needsLogin(method, path)).toBe(true)
  })

  it.each([['GET', '/api/public/schedule-bundle'], ['POST', '/api/auth/login'], ['POST', '/api/auth/setup'], ['GET', '/'], ['PUT', '/api/push/device'], ['POST', '/api/push/unregister']])('leaves %s %s open', async (method, path) => {
    expect(await needsLogin(method, path)).toBe(false)
  })
})

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest'
import type { H3Event } from 'h3'

describe('require-login middleware', () => {
  const requireUserSession = vi.fn()
  let handler: (event: H3Event) => Promise<void>

  beforeAll(async () => {
    vi.stubGlobal('defineEventHandler', (fn: unknown) => fn)
    vi.stubGlobal('getRequestURL', (event: { path: string }) => new URL(event.path, 'http://localhost'))
    vi.stubGlobal('requireUserSession', requireUserSession)
    handler = (await import('../../server/middleware/require-login')).default as unknown as typeof handler
  })
  beforeEach(() => requireUserSession.mockClear())
  afterAll(() => vi.unstubAllGlobals())

  const needsLogin = async (method: string, path: string) => {
    await handler({ method, path } as unknown as H3Event)
    return requireUserSession.mock.calls.length > 0
  }

  it.each([['POST', '/api/changes'], ['PUT', '/api/subjects/1'], ['DELETE', '/api/events/1?x=/api/auth/login']])('guards %s %s', async (method, path) => {
    expect(await needsLogin(method, path)).toBe(true)
  })

  it.each([['GET', '/api/public/schedule-bundle'], ['POST', '/api/auth/login'], ['GET', '/'], ['PUT', '/api/push/device'], ['POST', '/api/push/unregister']])('leaves %s %s open', async (method, path) => {
    expect(await needsLogin(method, path)).toBe(false)
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Client } from '@libsql/client'
import type { H3Event } from 'h3'
import { requireSuperadmin, requireUser } from '../../server/utils/auth'
import { useTestDatabase } from '../helpers/database'

describe('session checks', () => {
  let client: Client
  const clear = vi.fn()
  const signIn = (id: number, sessionVersion = 0) => vi.stubGlobal('getUserSession', async () => ({
    user: { id, username: 'x', name: null, role: 'superadmin' }, // isi cookie tidak dipercaya
    secure: { sessionVersion }
  }))
  const event = () => ({ context: {} }) as unknown as H3Event

  beforeEach(async () => {
    client = await useTestDatabase()
    await client.execute('INSERT INTO users (id, username, password, role, session_version) VALUES (1, \'ketua\', \'x\', \'superadmin\', 0), (2, \'ani\', \'x\', \'admin\', 3)')
    clear.mockClear()
    vi.stubGlobal('clearUserSession', clear)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    client.close()
  })

  it('takes the role from the database, not the cookie', async () => {
    signIn(2, 3)
    expect(await requireUser(event())).toMatchObject({ username: 'ani', role: 'admin' })
    await expect(requireSuperadmin(event())).rejects.toMatchObject({ statusCode: 403 })
    signIn(1)
    expect(await requireSuperadmin(event())).toMatchObject({ username: 'ketua' })
  })

  it.each([['a deleted account', 9, 0], ['a session from before a password change', 2, 2]])('refuses %s', async (_, id, version) => {
    signIn(id, version)
    await expect(requireUser(event())).rejects.toMatchObject({ statusCode: 401 })
    expect(clear).toHaveBeenCalledOnce()
  })

  it('refuses a visitor who is not signed in', async () => {
    vi.stubGlobal('getUserSession', async () => ({}))
    await expect(requireUser(event())).rejects.toMatchObject({ statusCode: 401 })
  })
})

import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword } from '../../server/lib/password'

describe('password hashing', () => {
  it('creates a salted Argon2id hash that verifies', async () => {
    const [first, second] = await Promise.all([hashPassword('rahasia é'), hashPassword('rahasia é')])
    expect(first).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/)
    expect(first).not.toBe(second)
    expect(await verifyPassword('rahasia é', first!)).toBe(true)
    expect(await verifyPassword('rahasia e', first!)).toBe(false)
  })

  it.each(['', 'rahasia', '$2b$10$abcdefghijklmnopqrstuv', '$argon2i$v=19$m=19456,t=2,p=1$YWJj$YWJj'])('rejects the stored value %j', async (stored) => {
    expect(await verifyPassword('rahasia', stored)).toBe(false)
  })
})

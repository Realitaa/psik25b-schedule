import { describe, expect, it, vi } from 'vitest'
import { loginKeySchema } from '../../shared/utils/account'
import { createLoginKey } from '../../app/utils/login-key'
import { createVerifier, isSameSecret, verifyLoginKey } from '../../server/lib/login-key'

vi.mock('../../app/utils/argon2', () => import('../helpers/argon2'))

describe('login key', () => {
  it('never changes for the same username and password', async () => {
    // Kalau tes ini gagal, semua admin yang sudah ada tidak bisa masuk lagi
    expect(await createLoginKey('ani', 'rahasia-é')).toBe('9w8bWri4Qp-qmK0HkutE0j2IIpcV9IuvyUY-PQWcMNk')
  })

  it('ignores how the username and accents were typed', async () => {
    const key = await createLoginKey('ani', 'rahasia-é')
    expect(loginKeySchema.safeParse(key).success).toBe(true)
    expect(await createLoginKey(' Ani ', 'rahasia-e\u0301')).toBe(key)
    expect(await createLoginKey('budi', 'rahasia-é')).not.toBe(key)
    expect(await createLoginKey('ani', 'Rahasia-é')).not.toBe(key)
  })
})

describe('verifier', () => {
  const key = 'A'.repeat(43)

  it('is salted, does not contain the key, and only matches that key', async () => {
    const [first, second] = [await createVerifier(key), await createVerifier(key)]
    expect(first).toMatch(/^v1\$[\w-]{22}\$[\w-]{43}$/)
    expect(first).not.toBe(second)
    expect(first).not.toContain(key)
    expect(await verifyLoginKey(key, first)).toBe(true)
    expect(await verifyLoginKey(`B${key.slice(1)}`, first)).toBe(false)
    // Isi database tidak bisa dipakai untuk masuk
    expect(await verifyLoginKey(first, first)).toBe(false)
  })

  it.each(['', 'v1$$', 'v1$abc', '$argon2id$v=19$m=19456,t=2,p=1$YWJj$YWJj'])('rejects the stored value %j', async (stored) => {
    expect(await verifyLoginKey(key, stored)).toBe(false)
  })

  it('compares setup codes of any length', async () => {
    expect(await isSameSecret('kode', 'kode')).toBe(true)
    expect(await isSameSecret('kode', 'kode lain yang lebih panjang')).toBe(false)
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Client } from '@libsql/client'
import { createVerifier } from '../../server/lib/login-key'
import { userRepository } from '../../server/repositories/user.repository'
import { AuthService } from '../../server/services/auth.service'
import { LoginLimiter } from '../../server/utils/login-limiter'
import { useTestDatabase } from '../helpers/database'

const key = (letter: string) => letter.repeat(43)

describe('AuthService', () => {
  const service = new AuthService()
  let client: Client

  beforeEach(async () => {
    client = await useTestDatabase()
    vi.stubEnv('USER0_USERNAME', 'Ketua')
    vi.stubEnv('USER0_PASSWORD', 'kode-pembuka')
    vi.stubEnv('USER0_NAME', 'Ketua Kelas')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.useRealTimers()
    client.close()
  })

  const setUp = (overrides = {}) => service.setUpSuperadmin({ username: 'ketua', setupCode: 'kode-pembuka', loginKey: key('k'), ...overrides }, '1.1.1.1')
  const login = (username: string, loginKey: string, ip = '1.1.1.1') => service.authenticate({ username, loginKey }, ip)

  describe('superadmin setup', () => {
    it('creates the superadmin once, then signs in with the new password', async () => {
      expect(await service.getSetupStatus()).toEqual({ needed: true, ready: true })
      expect(await setUp()).toMatchObject({ username: 'Ketua', name: 'Ketua Kelas', role: 'superadmin' })
      expect(await service.getSetupStatus()).toMatchObject({ needed: false })
      await expect(setUp()).rejects.toMatchObject({ statusCode: 403 })
      expect(await login('ketua', key('k'))).toMatchObject({ username: 'Ketua' })
    })

    it('needs the right code and username, and limits guesses', async () => {
      await expect(setUp({ setupCode: 'salah' })).rejects.toThrow('Username atau kode pembuka salah')
      await expect(setUp({ username: 'orang lain' })).rejects.toThrow('Username atau kode pembuka salah')
      for (let i = 0; i < 3; i++) await expect(setUp({ setupCode: 'salah' })).rejects.toMatchObject({ statusCode: 401 })
      await expect(setUp()).rejects.toMatchObject({ statusCode: 429 })
      expect(await userRepository.findAll()).toEqual([])
    })

    it('says so when the secrets are missing', async () => {
      vi.stubEnv('USER0_PASSWORD', '')
      expect(await service.getSetupStatus()).toEqual({ needed: true, ready: false })
      await expect(setUp({ setupCode: '' })).rejects.toThrow('belum diisi di server')
    })

    it('lets a superadmin from before login keys set a new password, and keeps the account', async () => {
      await client.execute('INSERT INTO users (id, username, password, role, session_version) VALUES (7, \'ketua\', \'$argon2id$lama\', \'superadmin\', 2)')
      expect(await service.getSetupStatus()).toMatchObject({ needed: true })
      expect(await setUp()).toMatchObject({ id: 7, sessionVersion: 3 })
      expect(await userRepository.findAll()).toHaveLength(1)
    })
  })

  describe('login', () => {
    beforeEach(async () => {
      await userRepository.createAdmin({ name: 'Ani', username: 'ani', password: await createVerifier(key('a')) })
    })

    it('refuses a wrong key and an unknown username the same way', async () => {
      await expect(login('ani', key('b'))).rejects.toThrow('Username atau password salah')
      await expect(login('tidak ada', key('a'))).rejects.toThrow('Username atau password salah')
    })

    it('stops after 5 wrong tries from one address, until 15 minutes later', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: 0 })
      for (let i = 0; i < 5; i++) await expect(login(i % 2 ? 'ani' : 'ANI', key('b'))).rejects.toMatchObject({ statusCode: 401 })
      await expect(login('ani', key('a'))).rejects.toMatchObject({ statusCode: 429 })
      expect(await login('ani', key('a'), '2.2.2.2')).toMatchObject({ username: 'ani' })
      vi.setSystemTime(15 * 60 * 1000)
      expect(await login('ani', key('a'))).toMatchObject({ username: 'ani' })
    })

    it('limits one account across addresses, and one address across accounts', async () => {
      for (let i = 0; i < 50; i++) await expect(login('ani', key('b'), `10.0.0.${i}`)).rejects.toMatchObject({ statusCode: 401 })
      await expect(login('ani', key('a'), '10.0.1.1')).rejects.toMatchObject({ statusCode: 429 })
      for (let i = 0; i < 30; i++) await expect(login(`orang-${i}`, key('b'), '9.9.9.9')).rejects.toMatchObject({ statusCode: 401 })
      await expect(login('orang-baru', key('b'), '9.9.9.9')).rejects.toMatchObject({ statusCode: 429 })
    })

    it('starts counting again after a successful login, and cleans up old rows', async () => {
      for (let round = 0; round < 3; round++) {
        for (let i = 0; i < 4; i++) await expect(login('ani', key('b'))).rejects.toMatchObject({ statusCode: 401 })
        await login('ani', key('a'))
      }
      await new LoginLimiter().cleanUp(new Date(Date.now() + 16 * 60 * 1000))
      expect((await client.execute('SELECT count(*) AS n FROM login_attempts')).rows[0]!.n).toBe(0)
    })
  })
})

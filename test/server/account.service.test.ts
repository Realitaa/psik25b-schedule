import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Client } from '@libsql/client'
import { verifyPassword } from '../../server/lib/password'
import { userRepository } from '../../server/repositories/user.repository'
import { readEnvUsers, seedUsers } from '../../server/seed/users'
import { AccountService } from '../../server/services/account.service'
import { RateLimiter } from '../../server/utils/rate-limiter'
import { useTestDatabase } from '../helpers/database'

const env = {
  USER0_USERNAME: 'ketua', USER0_PASSWORD: 'rahasia-ketua', USER0_NAME: 'Ketua',
  USER1_USERNAME: 'wakil', USER1_PASSWORD: 'rahasia-wakil',
  USER3_USERNAME: 'terlewat', USER3_PASSWORD: 'rahasia'
}

describe('accounts and roles', () => {
  let client: Client
  let service: AccountService
  const find = async (username: string) => (await userRepository.findByUsername(username))!

  beforeEach(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    client = await useTestDatabase()
    service = new AccountService(userRepository, new RateLimiter())
    await seedUsers(readEnvUsers(env))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    client.close()
  })

  it('makes only the first account from the environment a superadmin', async () => {
    expect((await userRepository.findAll()).map(u => [u.username, u.name, u.role])).toEqual([
      ['ketua', 'Ketua', 'superadmin'],
      ['wakil', 'wakil', 'admin']
    ])
  })

  it('does not bring back a deleted admin or reset a changed password', async () => {
    await service.deleteAdmin((await find('wakil')).id)
    await service.changeOwnPassword(await find('ketua'), { currentPassword: 'rahasia-ketua', newPassword: 'password-baru' })
    await seedUsers(readEnvUsers(env))
    expect((await userRepository.findAll()).map(u => u.username)).toEqual(['ketua'])
    expect(await verifyPassword('password-baru', (await find('ketua')).password)).toBe(true)
  })

  it('adds admins without exposing the password, and refuses a taken username', async () => {
    const created = await service.createAdmin({ name: 'Ani', username: 'ani', password: 'rahasia-ani' })
    expect(created).toMatchObject({ username: 'ani', role: 'admin' })
    expect(created).not.toHaveProperty('password')
    expect((await service.getAdmins()).map(a => a.username)).toEqual(['wakil', 'ani'])
    expect(JSON.stringify(await service.getAdmins())).not.toContain('argon2')
    await client.execute('UPDATE users SET username = \'Ani\' WHERE username = \'ani\'')
    await expect(service.createAdmin({ name: 'Ani 2', username: 'ani', password: 'rahasia-ani' })).rejects.toThrow('sudah dipakai')
  })

  it('ends existing sessions when a password changes, but not when a name changes', async () => {
    const admin = await find('wakil')
    expect((await service.updateOwnName(admin, 'Wakil Ketua')).sessionVersion).toBe(0)
    await service.resetAdminPassword(admin.id, 'dari-superadmin')
    const reset = await find('wakil')
    expect(reset).toMatchObject({ name: 'Wakil Ketua', sessionVersion: 1 })
    expect(await verifyPassword('dari-superadmin', reset.password)).toBe(true)
  })

  it('asks for the current password, and limits guesses', async () => {
    const admin = await find('wakil')
    const change = (currentPassword: string, newPassword = 'password-baru') => service.changeOwnPassword(admin, { currentPassword, newPassword })
    await expect(change('rahasia-wakil', 'rahasia-wakil')).rejects.toThrow('harus berbeda')
    await expect(service.deleteOwnAccount(admin, 'salah')).rejects.toThrow('Password saat ini salah')
    for (let i = 0; i < 4; i++) await expect(change('salah')).rejects.toThrow('Password saat ini salah')
    await expect(change('rahasia-wakil')).rejects.toThrow('Terlalu banyak percobaan')
  })

  it('lets an admin delete their own account and keeps what they made', async () => {
    const admin = await find('wakil')
    await client.execute({ sql: 'INSERT INTO holidays (date, name, author_id) VALUES (\'2027-08-20\', \'Dies natalis\', ?)', args: [admin.id] })
    await service.deleteOwnAccount(admin, 'rahasia-wakil')
    expect(await userRepository.findById(admin.id)).toBeUndefined()
    expect((await client.execute('SELECT name, author_id FROM holidays')).rows[0]).toMatchObject({ name: 'Dies natalis', author_id: null })
  })

  it('never deletes, renames or resets the superadmin from the admin page', async () => {
    const owner = await find('ketua')
    await expect(service.deleteOwnAccount(owner, 'rahasia-ketua')).rejects.toThrow('tidak bisa dihapus')
    await expect(service.deleteAdmin(owner.id)).rejects.toThrow('superadmin')
    await expect(service.renameAdmin(owner.id, 'x')).rejects.toThrow('superadmin')
    await expect(service.resetAdminPassword(owner.id, 'password-lain')).rejects.toThrow('superadmin')
    await userRepository.deleteAdmin(owner.id)
    expect(await find('ketua')).toMatchObject({ name: 'Ketua', sessionVersion: 0 })
    await expect(service.deleteAdmin(99)).rejects.toThrow('tidak ditemukan')
  })
})

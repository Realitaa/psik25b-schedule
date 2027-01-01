import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Client } from '@libsql/client'
import { createVerifier, verifyLoginKey } from '../../server/lib/login-key'
import { userRepository } from '../../server/repositories/user.repository'
import { AccountService } from '../../server/services/account.service'
import { useTestDatabase } from '../helpers/database'

const key = (letter: string) => letter.repeat(43)

describe('accounts and roles', () => {
  let client: Client
  const service = new AccountService()
  const find = async (username: string) => (await userRepository.findByUsername(username))!

  beforeEach(async () => {
    client = await useTestDatabase()
    await userRepository.saveSuperadmin({ username: 'ketua', name: 'Ketua', password: await createVerifier(key('k')) })
    await service.createAdmin({ name: 'Wakil', username: 'wakil', loginKey: key('w') })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    client.close()
  })

  it('adds admins without exposing the password, and refuses a taken username', async () => {
    const created = await service.createAdmin({ name: 'Ani', username: 'ani', loginKey: key('a') })
    expect(created).toMatchObject({ username: 'ani', role: 'admin' })
    expect(created).not.toHaveProperty('password')
    expect((await service.getAdmins()).map(a => a.username)).toEqual(['wakil', 'ani'])
    expect(JSON.stringify(await service.getAdmins())).not.toContain('v1$')
    await client.execute('UPDATE users SET username = \'Ani\' WHERE username = \'ani\'')
    await expect(service.createAdmin({ name: 'Ani 2', username: 'ani', loginKey: key('a') })).rejects.toThrow('sudah dipakai')
  })

  it('ends existing sessions when a password changes, but not when a name changes', async () => {
    const admin = await find('wakil')
    expect((await service.updateOwnName(admin, 'Wakil Ketua')).sessionVersion).toBe(0)
    await service.resetAdminPassword(admin.id, key('s'))
    const reset = await find('wakil')
    expect(reset).toMatchObject({ name: 'Wakil Ketua', sessionVersion: 1 })
    expect(await verifyLoginKey(key('s'), reset.password)).toBe(true)
  })

  it('asks for the current password, and limits guesses', async () => {
    const admin = await find('wakil')
    const change = (currentKey: string, newKey = key('n')) => service.changeOwnPassword(admin, { currentKey, newKey })
    await expect(change(key('w'), key('w'))).rejects.toThrow('harus berbeda')
    await expect(service.deleteOwnAccount(admin, key('x'))).rejects.toThrow('Password saat ini salah')
    for (let i = 0; i < 4; i++) await expect(change(key('x'))).rejects.toThrow('Password saat ini salah')
    await expect(change(key('w'))).rejects.toThrow('Terlalu banyak percobaan')
  })

  it('lets an admin delete their own account and keeps what they made', async () => {
    const admin = await find('wakil')
    await client.execute({ sql: 'INSERT INTO holidays (date, name, author_id) VALUES (\'2027-08-20\', \'Dies natalis\', ?)', args: [admin.id] })
    await service.deleteOwnAccount(admin, key('w'))
    expect(await userRepository.findById(admin.id)).toBeUndefined()
    expect((await client.execute('SELECT name, author_id FROM holidays')).rows[0]).toMatchObject({ name: 'Dies natalis', author_id: null })
  })

  it('never deletes, renames or resets the superadmin from the admin page', async () => {
    const owner = await find('ketua')
    await expect(service.deleteOwnAccount(owner, key('k'))).rejects.toThrow('tidak bisa dihapus')
    await expect(service.deleteAdmin(owner.id)).rejects.toThrow('superadmin')
    await expect(service.renameAdmin(owner.id, 'x')).rejects.toThrow('superadmin')
    await expect(service.resetAdminPassword(owner.id, key('l'))).rejects.toThrow('superadmin')
    await userRepository.deleteAdmin(owner.id)
    expect(await find('ketua')).toMatchObject({ name: 'Ketua', sessionVersion: 0 })
    await expect(service.deleteAdmin(99)).rejects.toThrow('tidak ditemukan')
  })
})

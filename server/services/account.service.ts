import type { AdminSelect, ChangePasswordDTO, CreateAdminDTO } from '#shared/types'
import type { UserSelect } from '../db/schema'
import { createVerifier, verifyLoginKey } from '../lib/login-key'
import { userRepository, type UserRepository } from '../repositories/user.repository'
import { ConflictException, ForbiddenException, NotFoundException, ValidationException } from '../utils/exceptions'
import { loginLimiter, type LoginLimiter } from '../utils/login-limiter'

export class AccountService {
  constructor(
    private readonly userRepo: UserRepository = userRepository,
    private readonly limiter: LoginLimiter = loginLimiter
  ) {}

  // Akun sendiri
  async updateOwnName(user: UserSelect, name: string): Promise<UserSelect> {
    return this.assertFound(await this.userRepo.updateName(user.id, name))
  }

  async changeOwnPassword(user: UserSelect, dto: ChangePasswordDTO): Promise<UserSelect> {
    await this.assertLoginKey(user, dto.currentKey)
    if (dto.newKey === dto.currentKey) throw new ValidationException('Password baru harus berbeda dari yang sekarang')
    return this.assertFound(await this.userRepo.updatePassword(user.id, await createVerifier(dto.newKey)))
  }

  async deleteOwnAccount(user: UserSelect, loginKey: string): Promise<void> {
    if (user.role === 'superadmin') throw new ForbiddenException('Akun superadmin tidak bisa dihapus')
    await this.assertLoginKey(user, loginKey)
    await this.userRepo.deleteAdmin(user.id)
  }

  // Admin lain, hanya untuk superadmin
  async getAdmins(): Promise<AdminSelect[]> {
    return (await this.userRepo.findAll()).filter(user => user.role === 'admin')
  }

  async createAdmin({ name, username, loginKey }: CreateAdminDTO): Promise<AdminSelect> {
    if (await this.userRepo.isUsernameTaken(username)) throw new ConflictException(`Username ${username} sudah dipakai`)
    return await this.userRepo.createAdmin({ name, username, password: await createVerifier(loginKey) })
  }

  async renameAdmin(id: number, name: string): Promise<void> {
    await this.assertAdmin(id)
    await this.userRepo.updateName(id, name)
  }

  async resetAdminPassword(id: number, loginKey: string): Promise<void> {
    await this.assertAdmin(id)
    await this.userRepo.updatePassword(id, await createVerifier(loginKey))
  }

  async deleteAdmin(id: number): Promise<void> {
    await this.assertAdmin(id)
    await this.userRepo.deleteAdmin(id)
  }

  private async assertAdmin(id: number): Promise<void> {
    const user = await this.userRepo.findById(id)
    if (!user) throw new NotFoundException('Admin tidak ditemukan')
    if (user.role !== 'admin') throw new ForbiddenException('Akun superadmin hanya bisa diatur dari halaman Akun saya')
  }

  /** Dibatasi, supaya sesi yang tertinggal terbuka tidak bisa dipakai menebak password */
  private async assertLoginKey(user: UserSelect, loginKey: string): Promise<void> {
    await this.limiter.checkAccount(user.id)
    if (!await verifyLoginKey(loginKey, user.password)) throw new ValidationException('Password saat ini salah')
    await this.limiter.clearAccount(user.id)
  }

  private assertFound(user: UserSelect | undefined): UserSelect {
    if (!user) throw new NotFoundException('Akun tidak ditemukan')
    return user
  }
}

export const accountService = new AccountService()

import type { AdminSelect, ChangePasswordDTO, CreateAdminDTO } from '#shared/types'
import type { UserSelect } from '../db/schema'
import { hashPassword, verifyPassword } from '../lib/password'
import { userRepository, type UserRepository } from '../repositories/user.repository'
import { ConflictException, ForbiddenException, NotFoundException, ValidationException } from '../utils/exceptions'
import { accountRateLimiter, type RateLimiter } from '../utils/rate-limiter'

export class AccountService {
  constructor(
    private readonly userRepo: UserRepository = userRepository,
    private readonly rateLimiter: RateLimiter = accountRateLimiter
  ) {}

  // Akun sendiri
  async updateOwnName(user: UserSelect, name: string): Promise<UserSelect> {
    return this.assertFound(await this.userRepo.updateName(user.id, name))
  }

  async changeOwnPassword(user: UserSelect, dto: ChangePasswordDTO): Promise<UserSelect> {
    await this.assertPassword(user, dto.currentPassword)
    if (dto.newPassword === dto.currentPassword) throw new ValidationException('Password baru harus berbeda dari yang sekarang')
    return this.assertFound(await this.userRepo.updatePassword(user.id, await hashPassword(dto.newPassword)))
  }

  async deleteOwnAccount(user: UserSelect, password: string): Promise<void> {
    if (user.role === 'superadmin') throw new ForbiddenException('Akun superadmin tidak bisa dihapus')
    await this.assertPassword(user, password)
    await this.userRepo.deleteAdmin(user.id)
  }

  // Admin lain, hanya untuk superadmin
  async getAdmins(): Promise<AdminSelect[]> {
    return (await this.userRepo.findAll()).filter(user => user.role === 'admin')
  }

  async createAdmin(dto: CreateAdminDTO): Promise<AdminSelect> {
    if (await this.userRepo.isUsernameTaken(dto.username)) throw new ConflictException(`Username ${dto.username} sudah dipakai`)
    return await this.userRepo.createAdmin({ ...dto, password: await hashPassword(dto.password) })
  }

  async renameAdmin(id: number, name: string): Promise<void> {
    await this.assertAdmin(id)
    await this.userRepo.updateName(id, name)
  }

  async resetAdminPassword(id: number, password: string): Promise<void> {
    await this.assertAdmin(id)
    await this.userRepo.updatePassword(id, await hashPassword(password))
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
  private async assertPassword(user: UserSelect, password: string): Promise<void> {
    this.rateLimiter.check(String(user.id), 5, 60 * 1000, 'Terlalu banyak percobaan. Coba lagi sebentar lagi.')
    if (!await verifyPassword(password, user.password)) throw new ValidationException('Password saat ini salah')
    this.rateLimiter.reset(String(user.id))
  }

  private assertFound(user: UserSelect | undefined): UserSelect {
    if (!user) throw new NotFoundException('Akun tidak ditemukan')
    return user
  }
}

export const accountService = new AccountService()

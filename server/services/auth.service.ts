import type { LoginDTO, SetupDTO, SetupStatus } from '#shared/types'
import type { UserSelect } from '../db/schema'
import { createVerifier, isSameSecret, verifyLoginKey } from '../lib/login-key'
import { userRepository, type UserRepository } from '../repositories/user.repository'
import { readEnv } from '../utils/env'
import { ForbiddenException, UnauthorizedException, ValidationException } from '../utils/exceptions'
import { loginLimiter, type LoginLimiter } from '../utils/login-limiter'

export class AuthService {
  constructor(
    private readonly userRepo: UserRepository = userRepository,
    private readonly limiter: LoginLimiter = loginLimiter
  ) {}

  async authenticate({ username, loginKey }: LoginDTO, ip: string): Promise<UserSelect> {
    await this.limiter.checkLogin(username, ip)
    const user = await this.userRepo.findByUsername(username)
    if (!user || !await verifyLoginKey(loginKey, user.password)) throw new UnauthorizedException()
    await this.limiter.clearLogin(username, ip)
    return user
  }

  /** `ready` bernilai false bila USER0_* belum diisi di server */
  async getSetupStatus(): Promise<SetupStatus> {
    const needed = !await this.userRepo.hasUsableSuperadmin()
    return { needed, ready: Boolean(readEnv('USER0_USERNAME') && readEnv('USER0_PASSWORD')) }
  }

  /** Membuat superadmin pertama. USER0_PASSWORD hanya menjadi kode pembuka, bukan password akunnya. */
  async setUpSuperadmin({ username, setupCode, loginKey }: SetupDTO, ip: string): Promise<UserSelect> {
    if (await this.userRepo.hasUsableSuperadmin()) throw new ForbiddenException('Superadmin sudah ada. Silakan masuk.')
    const expectedUsername = readEnv('USER0_USERNAME')?.trim()
    const expectedCode = readEnv('USER0_PASSWORD')
    if (!expectedUsername || !expectedCode) throw new ValidationException('USER0_USERNAME dan USER0_PASSWORD belum diisi di server')

    await this.limiter.checkSetup(ip)
    const isCodeRight = await isSameSecret(setupCode, expectedCode)
    if (!isCodeRight || username.toLowerCase() !== expectedUsername.toLowerCase()) {
      throw new UnauthorizedException('Username atau kode pembuka salah')
    }
    return await this.userRepo.saveSuperadmin({
      username: expectedUsername,
      name: readEnv('USER0_NAME')?.trim() || expectedUsername,
      password: await createVerifier(loginKey)
    })
  }
}

export const authService = new AuthService()

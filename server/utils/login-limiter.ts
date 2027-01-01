import { loginAttemptRepository, type LoginAttemptRepository } from '../repositories/login-attempt.repository'
import { TooManyRequestsException } from './exceptions'

const WINDOW_MS = 15 * 60 * 1000

interface Limit {
  key: string
  max: number
}

/**
 * Pencocokan kunci login sangat cepat, jadi pembatas ini yang menahan tebakan password.
 * Disimpan di D1, karena memori Worker tidak dipakai bersama dan bisa hilang kapan saja.
 */
export class LoginLimiter {
  constructor(private readonly repo: LoginAttemptRepository = loginAttemptRepository) {}

  /** Percobaan per akun dari satu alamat, per alamat, dan per akun dari semua alamat */
  async checkLogin(username: string, ip: string): Promise<void> {
    const name = username.trim().toLowerCase()
    await this.check([
      { key: `login:${name}:${ip}`, max: 5 },
      { key: `ip:${ip}`, max: 30 },
      { key: `user:${name}`, max: 50 }
    ])
  }

  async clearLogin(username: string, ip: string): Promise<void> {
    await this.repo.clear(`login:${username.trim().toLowerCase()}:${ip}`)
  }

  /** Pemeriksaan ulang password di halaman akun */
  async checkAccount(userId: number): Promise<void> {
    await this.check([{ key: `account:${userId}`, max: 5 }])
  }

  async clearAccount(userId: number): Promise<void> {
    await this.repo.clear(`account:${userId}`)
  }

  async checkSetup(ip: string): Promise<void> {
    await this.check([{ key: `setup:${ip}`, max: 5 }, { key: 'setup', max: 50 }])
  }

  async cleanUp(now = new Date()): Promise<void> {
    await this.repo.deleteExpired(now.getTime())
  }

  private async check(limits: Limit[]): Promise<void> {
    for (const { key, max } of limits) {
      if (await this.repo.add(key, Date.now(), WINDOW_MS) > max) {
        throw new TooManyRequestsException('Terlalu banyak percobaan. Coba lagi 15 menit lagi.')
      }
    }
  }
}

export const loginLimiter = new LoginLimiter()

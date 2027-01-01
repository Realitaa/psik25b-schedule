import { z } from 'zod'
import type { UserRole } from '../types'

export const ROLE_LABELS: Record<UserRole, string> = { superadmin: 'Superadmin', admin: 'Admin' }

export const nameSchema = z.string('Nama wajib diisi').trim().min(1, 'Nama wajib diisi').max(100, 'Nama maksimal 100 karakter')

export const newPasswordSchema = z.string('Password wajib diisi')
  .min(8, 'Password minimal 8 karakter')
  .max(128, 'Password maksimal 128 karakter')

export const currentPasswordSchema = z.string('Password saat ini wajib diisi')
  .min(1, 'Password saat ini wajib diisi')
  .max(128, 'Password salah')

/** 32 byte dalam base64url, hasil Argon2id di browser */
export const loginKeySchema = z.string('Password belum diproses').regex(/^[\w-]{43}$/, 'Password belum diproses. Muat ulang halaman, lalu coba lagi.')

export const usernameSchema = z.string('Username wajib diisi').trim()
  .regex(/^[a-z0-9._-]{3,32}$/, 'Username 3-32 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung')

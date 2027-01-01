/** superadmin juga mengelola akun admin. Hanya ada satu, yaitu akun pertama dari .env. */
export type UserRole = 'superadmin' | 'admin'

export interface UserSessionPayload {
  id: number
  username: string
  name: string | null
  role: UserRole
}

export interface LoginDTO {
  username: string
  password: string
}

export interface AdminSelect extends UserSessionPayload {
  createdAt: string | null
}

export interface CreateAdminDTO {
  name: string
  username: string
  password: string
}

export interface ChangePasswordDTO {
  currentPassword: string
  newPassword: string
}

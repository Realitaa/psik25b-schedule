/** superadmin juga mengelola akun admin. Hanya ada satu, yaitu akun pertama dari .env. */
export type UserRole = 'superadmin' | 'admin'

export interface UserSessionPayload {
  id: number
  username: string
  name: string | null
  role: UserRole
}

/** `loginKey` dihitung browser dari password. Password-nya sendiri tidak pernah dikirim. */
export interface LoginDTO {
  username: string
  loginKey: string
}

export interface SetupDTO extends LoginDTO {
  /** Isi USER0_PASSWORD */
  setupCode: string
}

export interface SetupStatus {
  needed: boolean
  ready: boolean
}

export interface AdminSelect extends UserSessionPayload {
  createdAt: string | null
}

export interface CreateAdminDTO {
  name: string
  username: string
  loginKey: string
}

export interface ChangePasswordDTO {
  currentKey: string
  newKey: string
}

export interface SemesterSelect {
  id: number
  number: number
  isActive: boolean
  createdAt: string | null
}

export interface CreateSemesterDTO {
  number: number
  isActive?: boolean
}

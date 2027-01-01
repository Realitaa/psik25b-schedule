export interface SemesterSelect {
  id: number
  number: number
  isActive: boolean
  createdAt: string | null
}

/** Dengan isi yang ikut terhapus bila semesternya dihapus */
export interface SemesterOverview extends SemesterSelect {
  subjectCount: number
  eventCount: number
}

export interface CreateSemesterDTO {
  number: number
  isActive?: boolean
}

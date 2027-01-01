import type { LecturerSelect } from './lecturer'

export interface SubjectSelect {
  id: number
  academicYearId: number | null
  name: string
  createdAt: string | null
}

export interface SubjectWithLecturers extends SubjectSelect {
  lecturers: LecturerSelect[]
}

export interface CreateSubjectDTO {
  academicYearId?: number | null
  name: string
  lecturerShortnames?: string[]
}

export interface UpdateSubjectDTO {
  academicYearId?: number | null
  name?: string
  lecturerShortnames?: string[]
}

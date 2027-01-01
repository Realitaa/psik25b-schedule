import type { LecturerSelect } from './lecturer'

export interface SubjectSelect {
  id: number
  semesterId: number | null
  name: string
  createdAt: string | null
}

export interface SubjectWithLecturers extends SubjectSelect {
  lecturers: LecturerSelect[]
}

export interface CreateSubjectDTO {
  semesterId?: number | null
  name: string
  lecturerShortnames?: string[]
}

export interface UpdateSubjectDTO {
  semesterId?: number | null
  name?: string
  lecturerShortnames?: string[]
}

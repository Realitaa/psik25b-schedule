export interface LecturerSelect {
  id: number
  name: string
  shortname: string
  nip: string | null
  phone: string | null
  /** Halaman dosen di sistem kepegawaian kampus */
  simpegUrl: string | null
  createdAt: string | null
}

export interface CreateLecturerDTO {
  name: string
  shortname: string
  nip?: string | null
  phone?: string | null
  simpegUrl?: string | null
}

export type UpdateLecturerDTO = Partial<CreateLecturerDTO>

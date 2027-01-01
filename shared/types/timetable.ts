import type { SubjectWithLecturers } from './subject'

export interface BlockSelect {
  id: number
  academicYearId: number
  name: string
  startDate: string | null // YYYY-MM-DD
  endDate: string | null // YYYY-MM-DD
}

export interface SaveBlockDTO {
  name: string
  startDate: string
  endDate: string
}

export interface CreateBlockDTO extends SaveBlockDTO {
  academicYearId: number
}

/** Jam dan tempat sebuah pertemuan */
export interface TimeAndPlace {
  timeStart: string
  timeEnd: string
  isOnline: boolean
  building: string | null
  floor: string | null
  room: string | null
}

/** Masa kuliah sebuah mata kuliah di satu blok */
export interface SubjectPeriodSelect {
  id: number
  subjectId: number
  blockId: number | null // kosong: sepanjang semester
  startDate: string | null // kosong: mengikuti blok
  endDate: string | null // kosong: mengikuti blok
}

/** Satu waktu kuliah rutin per minggu */
export interface ClassTimeSelect extends TimeAndPlace {
  id: number
  subjectId: number
  periodId: number | null
  day: string
  validFrom: string | null
  validUntil: string | null
}

export type ScheduleChangeKind = 'moved' | 'cancelled' | 'extra'

/** Perubahan untuk satu pertemuan */
export interface ScheduleChangeSelect {
  id: number
  subjectId: number
  scheduleId: number | null
  kind: ScheduleChangeKind
  originalDate: string | null
  newDate: string | null
  timeStart: string | null
  timeEnd: string | null
  isOnline: boolean
  building: string | null
  floor: string | null
  room: string | null
}

export interface Timetable {
  blocks: BlockSelect[]
  subjects: SubjectWithLecturers[]
  periods: SubjectPeriodSelect[]
  classTimes: ClassTimeSelect[]
  changes: ScheduleChangeSelect[]
}

export interface ClassTimeInput extends TimeAndPlace {
  day: string
}

export interface CreatePeriodsDTO {
  subjectId: number
  blockIds: Array<number | null>
  times: ClassTimeInput[]
}

export interface UpdatePeriodDTO {
  blockId: number | null
  startDate: string | null
  endDate: string | null
}

export interface PermanentMoveDTO extends ClassTimeInput {
  /** Tanggal mana pun di minggu pertama jadwal baru berlaku */
  from: string
}

export type SaveChangeDTO
  = | { kind: 'cancelled', scheduleId: number, originalDate: string }
    | ({ kind: 'moved', scheduleId: number, originalDate: string, newDate: string } & TimeAndPlace)
    | ({ kind: 'extra', subjectId: number, newDate: string } & TimeAndPlace)

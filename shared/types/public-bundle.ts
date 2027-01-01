import type { SemesterSelect } from './semester'
import type { EventSelect } from './event'
import type { HolidayItem } from './holiday'
import type { LecturerSelect } from './lecturer'
import type { Timetable } from './timetable'

export interface PublicScheduleBundle {
  version: string
  activeSemester: SemesterSelect | null
  lecturers: LecturerSelect[]
  timetable: Timetable
  events: EventSelect[]
  holidays: HolidayItem[]
  cachedAt: string
}

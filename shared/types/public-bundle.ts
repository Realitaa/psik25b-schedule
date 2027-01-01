import type { AcademicYearsResponse, AcademicYearSelect } from './academic-year'
import type { EventSelect } from './event'
import type { HolidayItem } from './holiday'
import type { LecturerSelect } from './lecturer'
import type { Timetable } from './timetable'

export interface PublicScheduleBundle {
  version: string
  activeYear: AcademicYearSelect | null
  academicYearsData: AcademicYearsResponse
  lecturers: LecturerSelect[]
  timetable: Timetable
  events: EventSelect[]
  holidays: HolidayItem[]
  cachedAt: string
}

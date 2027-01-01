import type { ClassTimeSelect, EventSelect, ScheduleChangeSelect, Timetable } from '../../shared/types'

/** Blok 1: 7 Sep – 30 Okt 2026, Blok 2: 2 Nov – 25 Des 2026 */
export function makeTimetable(overrides: Partial<Timetable> = {}): Timetable {
  return {
    blocks: [
      { id: 1, academicYearId: 1, name: 'Blok 1', startDate: '2026-09-07', endDate: '2026-10-30' },
      { id: 2, academicYearId: 1, name: 'Blok 2', startDate: '2026-11-02', endDate: '2026-12-25' }
    ],
    subjects: [
      { id: 1, academicYearId: 1, name: 'Basis Data', createdAt: null, lecturers: [] },
      { id: 2, academicYearId: 1, name: 'Algoritma', createdAt: null, lecturers: [] }
    ],
    periods: [
      { id: 1, subjectId: 1, blockId: 2, startDate: null, endDate: null },
      { id: 2, subjectId: 2, blockId: 1, startDate: null, endDate: null }
    ],
    classTimes: [makeClassTime({})],
    changes: [],
    ...overrides
  }
}

export function makeClassTime(overrides: Partial<ClassTimeSelect>): ClassTimeSelect {
  return {
    id: 1,
    subjectId: 1,
    periodId: 1,
    day: 'Selasa',
    timeStart: '08:00',
    timeEnd: '10:30',
    isOnline: false,
    building: null,
    floor: null,
    room: '2.1',
    validFrom: null,
    validUntil: null,
    ...overrides
  }
}

export function makeChange(overrides: Partial<ScheduleChangeSelect>): ScheduleChangeSelect {
  return {
    id: 1,
    subjectId: 1,
    scheduleId: 1,
    kind: 'moved',
    originalDate: '2026-11-17',
    newDate: '2026-11-19',
    timeStart: '13:00',
    timeEnd: '15:30',
    isOnline: false,
    building: null,
    floor: null,
    room: 'Lab 2',
    ...overrides
  }
}

export function makeEvent(overrides: Partial<EventSelect>): EventSelect {
  return {
    id: 1,
    subjectId: 1,
    scheduleId: null,
    kind: 'event',
    authorId: null,
    presetId: null,
    title: 'UTS',
    description: null,
    type: 'Ujian',
    color: null,
    icon: null,
    endDate: null,
    eventDate: '2026-11-20',
    timeStart: '09:00',
    timeEnd: '11:00',
    place: 'Aula',
    createdAt: null,
    ...overrides
  }
}

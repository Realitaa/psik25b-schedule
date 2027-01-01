import { describe, it, expect } from 'vitest'
import {
  applyChange,
  applyPermanentMove,
  assignLanes,
  buildWeek,
  findCollisions,
  findNewCollisions,
  formatPlace,
  formatShortPlace,
  getMonday,
  getSemesterWeeks,
  getSlotLabel,
  getSubjectTapes,
  getUpcomingSlots,
  planPermanentMove
} from '../../shared/utils/week'
import { makeChange, makeClassTime, makeEvent, makeTimetable } from '../helpers/timetable'

const monday = new Date(2026, 10, 16) // Senin, 16 November 2026, di Blok 2
const nextMonday = new Date(2026, 10, 23)
const view = (slots: ReturnType<typeof buildWeek>) => slots.map(s => [s.date, s.state])

describe('getMonday', () => {
  it('returns the Monday of the same week, also on Sunday', () => {
    expect(getMonday(new Date(2026, 10, 18, 9)).getDate()).toBe(16)
    expect(getMonday(new Date(2026, 10, 22, 9)).getDate()).toBe(16)
  })
})

describe('blocks', () => {
  it('shows a class only during its block', () => {
    const timetable = makeTimetable()
    expect(view(buildWeek(timetable, new Date(2026, 9, 26)))).toEqual([])
    expect(view(buildWeek(timetable, new Date(2026, 10, 2)))).toEqual([['2026-11-03', 'normal']])
    expect(view(buildWeek(timetable, new Date(2026, 11, 28)))).toEqual([])
  })

  it('lets a class continue after its block and says so', () => {
    const timetable = makeTimetable({
      periods: [{ id: 1, subjectId: 1, blockId: 1, startDate: null, endDate: '2026-11-10' }]
    })
    expect(buildWeek(timetable, new Date(2026, 9, 26)).map(getSlotLabel)).toEqual([''])
    expect(buildWeek(timetable, new Date(2026, 10, 9)).map(getSlotLabel)).toEqual(['Lanjutan Blok 1'])
    expect(buildWeek(timetable, monday)).toEqual([])
  })

  it('lets a class end before its block', () => {
    const timetable = makeTimetable({
      periods: [{ id: 1, subjectId: 1, blockId: 2, startDate: null, endDate: '2026-11-17' }]
    })
    expect(view(buildWeek(timetable, monday))).toEqual([['2026-11-17', 'normal']])
    expect(buildWeek(timetable, nextMonday)).toEqual([])
  })

  it('runs all semester without a block', () => {
    const timetable = makeTimetable({
      periods: [{ id: 1, subjectId: 1, blockId: null, startDate: null, endDate: null }]
    })
    expect(buildWeek(timetable, new Date(2026, 8, 7))).toHaveLength(1)
  })

  it('numbers every week, also gaps and meetings after the last block', () => {
    const timetable = makeTimetable({
      blocks: [
        { id: 1, academicYearId: 1, name: 'Blok 1', startDate: '2026-09-09', endDate: '2026-09-18' },
        { id: 2, academicYearId: 1, name: 'Blok 2', startDate: '2026-09-28', endDate: '2026-10-02' }
      ],
      periods: [{ id: 1, subjectId: 1, blockId: 2, startDate: null, endDate: '2026-10-06' }]
    })
    expect(getSemesterWeeks(timetable).map(w => [w.number, w.monday, w.block?.name])).toEqual([
      [1, '2026-09-07', 'Blok 1'],
      [2, '2026-09-14', 'Blok 1'],
      [3, '2026-09-21', undefined],
      [4, '2026-09-28', 'Blok 2'],
      [5, '2026-10-05', undefined]
    ])
    expect(getSemesterWeeks(makeTimetable({ blocks: [] }))).toEqual([])
  })
})

describe('several meetings a week', () => {
  it('moves one meeting without touching the others', () => {
    const timetable = makeTimetable({
      classTimes: [makeClassTime({}), makeClassTime({ id: 2, day: 'Kamis' }), makeClassTime({ id: 3, day: 'Jumat' })],
      changes: [makeChange({ newDate: '2026-11-18' })]
    })
    expect(view(buildWeek(timetable, monday))).toEqual([
      ['2026-11-17', 'away'],
      ['2026-11-18', 'moved'],
      ['2026-11-19', 'normal'],
      ['2026-11-20', 'normal']
    ])
  })
})

describe('changes for one meeting', () => {
  it('shows both the original and the new time', () => {
    const slots = buildWeek(makeTimetable({ changes: [makeChange({})] }), monday)
    expect(view(slots)).toEqual([['2026-11-17', 'away'], ['2026-11-19', 'moved']])
    expect(slots.map(getSlotLabel)).toEqual(['Pindah ke Kamis 13.00', 'Dari Selasa 08.00'])
  })

  it('can move a meeting earlier, into another week', () => {
    const timetable = makeTimetable({ changes: [makeChange({ originalDate: '2026-11-24', newDate: '2026-11-20' })] })
    const [, early] = buildWeek(timetable, monday)
    expect([early?.date, early?.state, getSlotLabel(early!)]).toEqual(['2026-11-20', 'moved', 'Dari Selasa 24 Nov 08.00'])
    expect(buildWeek(timetable, nextMonday).map(getSlotLabel)).toEqual(['Pindah ke Jumat 20 Nov 13.00'])
    // Kuliah aslinya tidak muncul lagi setelah penggantinya lewat
    expect(getUpcomingSlots(timetable, new Date(2026, 10, 21, 8)).map(s => s.date)).toEqual([])
  })

  it('cancels only that date', () => {
    const timetable = makeTimetable({ changes: [makeChange({ kind: 'cancelled', newDate: null })] })
    expect(view(buildWeek(timetable, monday))).toEqual([['2026-11-17', 'skipped']])
    expect(view(buildWeek(timetable, nextMonday))).toEqual([['2026-11-24', 'normal']])
  })

  it('shows an extra meeting, also outside the block', () => {
    const extra = makeChange({ kind: 'extra', scheduleId: null, originalDate: null, newDate: '2026-12-29' })
    expect(view(buildWeek(makeTimetable({ changes: [extra] }), new Date(2026, 11, 28)))).toEqual([['2026-12-29', 'extra']])
  })

  it('drops the replacement when the class has ended before the original date', () => {
    const timetable = makeTimetable({
      periods: [{ id: 1, subjectId: 1, blockId: 2, startDate: null, endDate: '2026-11-13' }],
      changes: [makeChange({})]
    })
    expect(buildWeek(timetable, monday)).toEqual([])
  })
})

describe('planPermanentMove', () => {
  const next = { ...makeClassTime({ day: 'Jumat', timeStart: '13:00', timeEnd: '15:30' }) }
  const input = { day: next.day, timeStart: next.timeStart, timeEnd: next.timeEnd, isOnline: false, building: null, floor: null, room: 'Lab 2' }

  it('keeps past weeks and uses the new time from that week on', () => {
    const timetable = makeTimetable()
    const plan = planPermanentMove(timetable.classTimes[0]!, timetable, '2026-11-17', input)!
    const moved = { ...timetable, classTimes: [plan.updated, { ...plan.history!, id: 99 }] }
    expect(view(buildWeek(moved, new Date(2026, 10, 9)))).toEqual([['2026-11-10', 'normal']])
    expect(view(buildWeek(moved, monday))).toEqual([['2026-11-20', 'normal']])
    expect(view(buildWeek(moved, new Date(2026, 11, 21)))).toEqual([['2026-12-25', 'normal']])
    expect(buildWeek(moved, new Date(2026, 11, 28))).toEqual([])
  })

  it('needs no history before the first meeting, and refuses after the last', () => {
    const timetable = makeTimetable()
    expect(planPermanentMove(timetable.classTimes[0]!, timetable, '2026-11-03', input)?.history).toBeNull()
    expect(planPermanentMove(timetable.classTimes[0]!, timetable, '2026-12-29', input)).toBeNull()
  })
})

describe('events', () => {
  it('puts a timed event in the week, and leaves out tasks and untimed events', () => {
    const events = [makeEvent({}), makeEvent({ id: 2, timeStart: null }), makeEvent({ id: 3, kind: 'task' })]
    const slots = buildWeek(makeTimetable({ classTimes: [] }), monday, events)
    expect(slots.map(s => [s.name, s.date, getSlotLabel(s)])).toEqual([['UTS Basis Data', '2026-11-20', 'Ujian']])
  })

  it('merges an exam into the class meeting it replaces', () => {
    const exam = makeEvent({ eventDate: '2026-11-17', timeStart: '08:00', timeEnd: '10:00' })
    expect(buildWeek(makeTimetable(), monday, [exam]).map(s => [s.name, s.state])).toEqual([['UTS Basis Data', 'normal']])
    // Kalau kuliahnya ditiadakan, ujiannya tetap tampil sendiri
    const cancelled = makeChange({ kind: 'cancelled', newDate: null })
    expect(view(buildWeek(makeTimetable({ changes: [cancelled] }), monday, [exam]))).toEqual([['2026-11-17', 'skipped'], ['2026-11-17', 'event']])
  })
})

describe('getUpcomingSlots', () => {
  it('skips finished and cancelled meetings', () => {
    const now = new Date(2026, 10, 17, 11, 0) // Selasa 11.00, kuliah pagi sudah selesai
    expect(getUpcomingSlots(makeTimetable(), now).map(s => s.date)).toEqual(['2026-11-24'])
    const cancelled = makeChange({ kind: 'cancelled', originalDate: '2026-11-24', newDate: null })
    expect(getUpcomingSlots(makeTimetable({ changes: [cancelled] }), now)).toEqual([])
  })
})

describe('a change at the same time', () => {
  const online = { originalDate: '2026-11-17', newDate: '2026-11-17', timeStart: '08:00', timeEnd: '10:30', isOnline: true, room: null }

  it.each([
    ['only becomes online', online, 'Jadi daring'],
    ['only changes room', { ...online, isOnline: false, room: 'Lab 2' }, 'Ganti ruang'],
    ['shifts a little', { ...online, isOnline: false, room: '2.1', timeStart: '09:00' }, 'Semula 08.00–10.30'],
    ['shifts and becomes online', { ...online, timeEnd: '10:00' }, 'Jadi daring, semula 08.00–10.30']
  ])('shows one box when it %s', (_, change, label) => {
    const slots = buildWeek(makeTimetable({ changes: [makeChange(change)] }), monday)
    expect(slots.map(s => [s.state, getSlotLabel(s)])).toEqual([['adjusted', label]])
  })

  it('still shows both when it moves to a separate time that day', () => {
    const change = makeChange({ ...online, timeStart: '13:00', timeEnd: '15:00' })
    expect(buildWeek(makeTimetable({ changes: [change] }), monday).map(s => s.state)).toEqual(['away', 'moved'])
  })
})

describe('findNewCollisions', () => {
  const other = makeClassTime({ id: 2, subjectId: 2, day: 'Kamis', timeStart: '13:00', timeEnd: '15:00' })
  const before = makeTimetable({ classTimes: [makeClassTime({}), other] })
  const moved = (overrides = {}) => findNewCollisions(before, applyChange(before, makeChange(overrides)))

  it('finds another class at the same time, but not one that only touches it', () => {
    expect(moved().map(c => [c.date, c.slots.map(s => s.name).sort()])).toEqual([['2026-11-19', ['Algoritma', 'Basis Data']]])
    expect(moved({ timeStart: '15:00', timeEnd: '17:00' })).toEqual([])
  })

  it('never counts a class against itself, a cancelled class or a class that moved away', () => {
    expect(moved({ newDate: '2026-11-17', timeStart: '08:00', timeEnd: '10:30', isOnline: true })).toEqual([])
    const cancelled = { ...before, changes: [makeChange({ id: 5, scheduleId: 2, subjectId: 2, kind: 'cancelled', originalDate: '2026-11-19', newDate: null })] }
    expect(findNewCollisions(cancelled, applyChange(cancelled, makeChange({})))).toEqual([])
  })

  it('checks every week of a permanent move', () => {
    const after = applyPermanentMove(before, before.classTimes[0]!, '2026-12-08', { ...other })
    // Algoritma ikut periode yang sama, jadi bertabrakan pada 10, 17, dan 24 Desember
    expect(findNewCollisions(before, after).map(c => c.date)).toEqual(['2026-12-10', '2026-12-17', '2026-12-24'])
  })

  it('ignores collisions that already existed', () => {
    const messy = makeTimetable({ classTimes: [makeClassTime({}), makeClassTime({ id: 2, subjectId: 2 })] })
    expect(findCollisions(messy).length).toBeGreaterThan(0)
    expect(findNewCollisions(messy, messy)).toEqual([])
  })

  it('also compares classes without any dates', () => {
    const undated = makeTimetable({ blocks: [], periods: [], classTimes: [makeClassTime({}), makeClassTime({ id: 2, subjectId: 2 })] })
    expect(findCollisions(undated).length).toBeGreaterThan(0)
  })
})

describe('assignLanes', () => {
  it('puts overlapping classes side by side and leaves the rest full width', () => {
    const slots = buildWeek(makeTimetable({
      classTimes: [
        makeClassTime({ id: 1 }),
        makeClassTime({ id: 2, timeStart: '09:00', timeEnd: '11:00' }),
        makeClassTime({ id: 3, timeStart: '13:00', timeEnd: '15:00' })
      ]
    }), monday)
    expect([...assignLanes(slots).values()]).toEqual([
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 1 }
    ])
  })
})

describe('labels', () => {
  it('formats places', () => {
    expect(formatShortPlace(makeClassTime({ room: '2.1' }))).toBe('Ruang 2.1')
    expect(formatPlace(makeClassTime({ room: 'Lab 1', building: 'Fasilkom', floor: '2' }))).toBe('Lab 1, Fasilkom, lantai 2')
    expect(formatPlace(makeClassTime({ isOnline: true }))).toBe('Daring')
    expect(formatPlace(makeClassTime({ room: null }))).toBe('Tempat belum ditentukan')
    expect(formatPlace(makeClassTime({ room: null, building: 'Fasilkom', floor: '2' }))).toBe('Fasilkom, lantai 2')
  })

  it('gives each subject a stable colour', () => {
    const tapes = getSubjectTapes([{ id: 9 }, { id: 3 }])
    expect(tapes.get(3)).toBe('var(--tape-1)')
    expect(tapes.get(9)).toBe('var(--tape-2)')
  })
})

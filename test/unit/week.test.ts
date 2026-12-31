import { describe, it, expect } from 'vitest'
import type { ScheduleWithSubject } from '#shared/types'
import {
  assignLanes,
  buildWeek,
  formatPlace,
  formatShortPlace,
  getMonday,
  getSlotLabel,
  getSubjectTapes,
  getUpcomingSlots
} from '../../shared/utils/week'

function make(overrides: Partial<ScheduleWithSubject>): ScheduleWithSubject {
  return {
    id: 1,
    subjectId: 1,
    type: 'regular',
    parentScheduleId: null,
    status: 'active',
    skippedUntil: null,
    isOnline: false,
    building: null,
    floor: null,
    room: 'Lab 1',
    day: 'Selasa',
    timeStart: '08:00',
    timeEnd: '10:30',
    endDate: null,
    createdAt: '2026-11-01 00:00:00',
    ...overrides
  }
}

const monday = new Date(2026, 10, 16) // Senin, 16 November 2026
const nextMonday = new Date(2026, 10, 23)

const move = (overrides: Partial<ScheduleWithSubject> = {}) => make({
  id: 2,
  type: 'temporary_move',
  parentScheduleId: 1,
  day: 'Kamis',
  timeStart: '13:00',
  timeEnd: '15:30',
  endDate: '2026-11-19T08:30:00.000Z',
  createdAt: '2026-11-16 02:00:00',
  ...overrides
})

describe('getMonday', () => {
  it('returns the Monday of the same week, also on Sunday', () => {
    expect(getMonday(new Date(2026, 10, 18, 9)).getDate()).toBe(16)
    expect(getMonday(new Date(2026, 10, 22, 9)).getDate()).toBe(16)
  })
})

describe('buildWeek', () => {
  it('shows a moved class at its new time and marks the original as moved away', () => {
    const slots = buildWeek([make({}), move()], monday)
    expect(slots.map(s => [s.date, s.state])).toEqual([
      ['2026-11-17', 'away'],
      ['2026-11-19', 'moved']
    ])
    expect(slots.map(getSlotLabel)).toEqual(['Pindah ke Kamis 13.00', 'Dari Selasa'])
  })

  it('returns to the regular time the week after a temporary move', () => {
    expect(buildWeek([make({}), move()], nextMonday).map(s => [s.date, s.state])).toEqual([['2026-11-24', 'normal']])
  })

  it('keeps the regular class visible when the replacement was meant for an earlier meeting', () => {
    // Jumat 20 Nov dipindah ke Senin 23 Nov: Jumat 27 Nov tetap ada kuliah
    const friday = make({ day: 'Jumat' })
    const replacement = move({ day: 'Senin', endDate: '2026-11-23T03:30:00.000Z' })
    expect(buildWeek([friday, replacement], nextMonday).map(s => s.state)).toEqual(['moved', 'normal'])
  })

  it('marks only the skipped date', () => {
    const skipped = make({ status: 'skipped', skippedUntil: '2026-11-24T03:30:00.000Z' })
    expect(buildWeek([skipped], monday)[0]?.state).toBe('normal')
    expect(buildWeek([skipped], nextMonday)[0]?.state).toBe('skipped')
  })

  it('leaves out ended classes', () => {
    expect(buildWeek([make({ status: 'ended' })], monday)).toEqual([])
  })
})

describe('getUpcomingSlots', () => {
  it('skips finished and cancelled meetings', () => {
    const now = new Date(2026, 10, 17, 11, 0) // Selasa 11.00, kuliah pagi sudah selesai
    expect(getUpcomingSlots([make({})], now).map(s => s.date)).toEqual(['2026-11-24'])
    expect(getUpcomingSlots([make({ status: 'skipped', skippedUntil: '2026-11-24T03:30:00.000Z' })], now)).toEqual([])
  })
})

describe('assignLanes', () => {
  it('puts overlapping classes side by side and leaves the rest full width', () => {
    const slots = buildWeek([
      make({ id: 1 }),
      make({ id: 2, timeStart: '09:00', timeEnd: '11:00' }),
      make({ id: 3, timeStart: '13:00', timeEnd: '15:00' })
    ], monday)
    expect([...assignLanes(slots).values()]).toEqual([
      { lane: 0, lanes: 2 },
      { lane: 1, lanes: 2 },
      { lane: 0, lanes: 1 }
    ])
  })
})

describe('labels', () => {
  it('formats places', () => {
    expect(formatShortPlace(make({ room: '2.1' }))).toBe('Ruang 2.1')
    expect(formatPlace(make({ building: 'Fasilkom', floor: '2' }))).toBe('Lab 1, Fasilkom, lantai 2')
    expect(formatPlace(make({ isOnline: true }))).toBe('Daring')
    expect(formatPlace(make({ room: null }))).toBe('Tempat belum ditentukan')
    expect(formatPlace(make({ room: null, building: 'Fasilkom', floor: '2' }))).toBe('Fasilkom, lantai 2')
  })

  it('gives each subject a stable colour', () => {
    const tapes = getSubjectTapes([make({ subjectId: 9 }), make({ subjectId: 3 }), make({ subjectId: 9 })])
    expect(tapes.get(3)).toBe('var(--tape-1)')
    expect(tapes.get(9)).toBe('var(--tape-2)')
  })
})

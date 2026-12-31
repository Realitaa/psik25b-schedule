import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import NowHeadline from '~/components/schedule/NowHeadline.vue'
import type { DayStatusResult, ScheduleWithSubject } from '#shared/types'

const weekday: DayStatusResult = { status: 'Weekday', description: 'Hari Kuliah', dateStr: '2026-11-18' }

function make(overrides: Partial<ScheduleWithSubject>, name = 'Pemrograman Web'): ScheduleWithSubject {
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
    day: 'Rabu',
    timeStart: '09:00',
    timeEnd: '11:30',
    endDate: null,
    createdAt: '2026-11-01 00:00:00',
    subject: { id: 1, academicYearId: 1, name, createdAt: null, lecturers: [] },
    ...overrides
  }
}

async function render(schedules: ScheduleWithSubject[], now: Date, dayStatus = weekday) {
  const wrapper = await mountSuspended(NowHeadline, { props: { schedules, now, dayStatus } })
  return wrapper
}

describe('NowHeadline', () => {
  it('announces the next class', async () => {
    const wrapper = await render([make({})], new Date(2026, 10, 18, 7, 0))
    expect(wrapper.get('h1').text()).toBe('Pemrograman Web, jam 09.00 di Lab 1')
    expect(wrapper.text()).toContain('Setelah itu tidak ada kuliah lagi hari ini.')
  })

  it('shows when the running class ends', async () => {
    const wrapper = await render([make({ isOnline: true })], new Date(2026, 10, 18, 10, 0))
    expect(wrapper.get('h1').text()).toBe('Pemrograman Web, sampai 11.30 daring')
    expect(wrapper.text()).toContain('Sedang berlangsung')
  })

  it('points to the next class once today is done', async () => {
    const wrapper = await render([make({})], new Date(2026, 10, 18, 12, 0))
    expect(wrapper.get('h1').text()).toBe('Kuliah hari ini sudah selesai')
    expect(wrapper.text()).toContain('Berikutnya Pemrograman Web, Rabu depan jam 09.00 di Lab 1.')
  })

  it('names the holiday and lists a skipped class', async () => {
    const skipped = make({ status: 'skipped', skippedUntil: '2026-11-18T04:30:00.000Z' })
    const wrapper = await render([skipped], new Date(2026, 10, 18, 7, 0), { ...weekday, status: 'Holiday', description: 'Libur Contoh' })
    expect(wrapper.get('h1').text()).toBe('Tidak ada kuliah hari ini')
    expect(wrapper.text()).toContain('Libur Contoh')
    expect(wrapper.text()).toContain('Pemrograman Web ditiadakan minggu ini')
  })
})

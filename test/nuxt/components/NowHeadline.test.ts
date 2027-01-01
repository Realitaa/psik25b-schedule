import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import NowHeadline from '~/components/schedule/NowHeadline.vue'
import type { ClassTimeSelect, EventSelect, HolidayItem, Timetable } from '#shared/types'
import { makeChange, makeClassTime, makeEvent, makeTimetable } from '../../helpers/timetable'

const timetable = (classTime: Partial<ClassTimeSelect> = {}, overrides: Partial<Timetable> = {}) => makeTimetable({
  classTimes: [makeClassTime({ day: 'Rabu', timeStart: '09:00', timeEnd: '11:30', room: 'Lab 1', ...classTime })],
  ...overrides
})

async function render(data: Timetable, now: Date, holidays: HolidayItem[] = [], events: EventSelect[] = []) {
  return await mountSuspended(NowHeadline, { props: { timetable: data, events, now, holidays } })
}

describe('NowHeadline', () => {
  it('announces the next class', async () => {
    const wrapper = await render(timetable(), new Date(2026, 10, 18, 7, 0))
    expect(wrapper.get('h1').text()).toBe('Basis Data, jam 09.00 di Lab 1')
    expect(wrapper.text()).toContain('Setelah itu tidak ada kuliah lagi hari ini.')
  })

  it('shows when the running class ends', async () => {
    const wrapper = await render(timetable({ isOnline: true }), new Date(2026, 10, 18, 10, 0))
    expect(wrapper.get('h1').text()).toBe('Basis Data, sampai 11.30 daring')
    expect(wrapper.text()).toContain('Sedang berlangsung')
  })

  it('points to the next class once today is done', async () => {
    const wrapper = await render(timetable(), new Date(2026, 10, 18, 12, 0))
    expect(wrapper.get('h1').text()).toBe('Kuliah hari ini sudah selesai')
    expect(wrapper.text()).toContain('Berikutnya Basis Data, Rabu depan jam 09.00 di Lab 1.')
  })

  it('names the holiday and lists a skipped class', async () => {
    const data = timetable({}, { changes: [makeChange({ kind: 'cancelled', originalDate: '2026-11-18', newDate: null })] })
    const wrapper = await render(data, new Date(2026, 10, 18, 7, 0), [{ date: '2026-11-18', name: 'Libur Contoh', type: 'leave' }])
    expect(wrapper.get('h1').text()).toBe('Tidak ada kuliah hari ini')
    expect(wrapper.text()).toContain('Rabu, 18 November 2026, Cuti bersama Libur Contoh')
    expect(wrapper.text()).toContain('Basis Data ditiadakan minggu ini')
  })

  it('announces an exam and a meeting moved earlier from next week', async () => {
    const data = timetable({}, { changes: [makeChange({ originalDate: '2026-11-25', newDate: '2026-11-20' })] })
    const wrapper = await render(data, new Date(2026, 10, 18, 12, 0), [], [makeEvent({ eventDate: '2026-11-18', timeStart: '13:00', timeEnd: '15:00' })])
    expect(wrapper.get('h1').text()).toBe('UTS Basis Data, jam 13.00 di Aula')
    expect(wrapper.text()).toContain('Basis Data pindah ke minggu ini')
    expect(wrapper.text()).toContain('Dari Rabu 25 Nov 09.00 ke Jumat 13.00 di Lab 2.')
  })

  it.each([
    ['only goes online', { timeStart: '09:00', timeEnd: '11:30' }, 'Basis Data jadi daring minggu depan', 'Rabu 09.00 daring.'],
    ['also shifts', { timeStart: '10:00', timeEnd: '11:30' }, 'Basis Data jadi daring minggu depan', 'Rabu 10.00 daring, semula 09.00–11.30.'],
    ['only shifts', { timeStart: '10:00', timeEnd: '11:30', isOnline: false, room: 'Lab 1' }, 'Basis Data ganti jam minggu depan', 'Rabu 10.00 di Lab 1, semula 09.00–11.30.']
  ])('explains a class that %s', async (_, change, title, detail) => {
    const data = timetable({}, { changes: [makeChange({ originalDate: '2026-11-25', newDate: '2026-11-25', isOnline: true, room: null, ...change })] })
    const wrapper = await render(data, new Date(2026, 10, 18, 12, 0))
    expect(wrapper.text()).toContain(title)
    expect(wrapper.text()).toContain(detail)
  })
})

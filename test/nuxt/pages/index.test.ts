import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { makeClassTime } from '../../helpers/timetable'
import IndexPage from '~/pages/index.vue'

describe('IndexPage (Public Portal)', () => {
  // Judul minggu bergantung pada hari ini, jadi tanggalnya dikunci ke hari Senin
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-08-31T09:00:00+07:00') })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('should fetch data from consolidated bundle API and render schedule and lecturers correctly', async () => {
    // Mock the consolidated endpoint called by useAsyncData in index.vue
    registerEndpoint('/api/public/schedule-bundle', () => ({
      version: '2026-08-26T00:00:00.000Z',
      cachedAt: '2026-08-26T00:00:00.000Z',
      activeSemester: { id: 1, number: 3, isActive: true, createdAt: '2026-01-01' },
      lecturers: [
        {
          id: 1,
          name: 'Dr. Budi Santoso',
          shortname: 'BS',
          nip: '198501012010121001',
          phone: '081234567890',
          simpegUrl: null,
          createdAt: null
        }
      ],
      events: [],
      holidays: [],
      timetable: {
        blocks: [],
        subjects: [{
          id: 1,
          semesterId: 1,
          name: 'Pemrograman Web Lanjut',
          createdAt: null,
          lecturers: [{ id: 1, name: 'Dr. Budi Santoso', shortname: 'BS', nip: '198501012010121001', phone: '081234567890', simpegUrl: null, createdAt: null }]
        }],
        periods: [{ id: 1, subjectId: 1, blockId: null, startDate: null, endDate: null }],
        classTimes: [makeClassTime({ day: 'Senin', building: 'Gedung A', floor: '3', room: 'Lab 1' })],
        changes: []
      }
    }))

    // Mount the index page suspended inside Nuxt runtime
    const wrapper = await mountSuspended(IndexPage)

    // Assertions
    expect(wrapper.text()).toContain('Minggu ini')
    expect(wrapper.text()).toContain('Semester 3')
    expect(wrapper.text()).toContain('Senin 08.00–10.30, Lab 1, Gedung A, lantai 3')
    expect(wrapper.text()).toContain('Pemrograman Web Lanjut')
    expect(wrapper.text()).toContain('NIP 198501012010121001')
    expect(wrapper.text()).toContain('Dr. Budi Santoso')
    expect(wrapper.text()).toContain('BS')
    expect(wrapper.text()).toContain('081234567890')

    // Cadangan saat koneksi putus harus bisa dibaca lagi
    const saved = JSON.parse(localStorage.getItem('classtime_public_schedule_bundle_v5')!)
    expect(saved.lecturers[0].name).toBe('Dr. Budi Santoso')
  })
})

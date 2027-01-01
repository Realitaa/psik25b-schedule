import type {
  AcademicYearSelect,
  AcademicYearsResponse,
  EventPresetSelect,
  EventSelect,
  HolidayOverview,
  LecturerSelect,
  Timetable
} from '#shared/types'
import { getApiErrorMessage } from '~/utils/error'

interface AdminData {
  years: AcademicYearSelect[]
  activeYear: AcademicYearSelect | null
  lecturers: LecturerSelect[]
  timetable: Timetable
  events: EventSelect[]
  presets: EventPresetSelect[]
  holidays: HolidayOverview
}

/** Data halaman kelola, dipakai bersama oleh semua subhalaman */
export function useAdminData() {
  const data = useState<AdminData | null>('admin-data', () => null)
  const loadError = useState('admin-load-error', () => '')
  const saving = useState('admin-saving', () => false)
  const toast = useToast()

  async function load() {
    try {
      const [years, lecturers, timetable, events, presets, holidays] = await Promise.all([
        $fetch<AcademicYearsResponse>('/api/academic-years'),
        $fetch<LecturerSelect[]>('/api/lecturers'),
        $fetch<Timetable>('/api/timetable'),
        $fetch<EventSelect[]>('/api/events'),
        $fetch<EventPresetSelect[]>('/api/event-presets'),
        $fetch<HolidayOverview>('/api/holidays')
      ])
      const subjectIds = new Set(timetable.subjects.map(s => s.id))
      data.value = {
        years: years.years,
        activeYear: years.years.find(y => y.id === years.activeYearId) || null,
        lecturers,
        timetable,
        events: events.filter(e => subjectIds.has(e.subjectId)),
        presets,
        holidays
      }
      loadError.value = ''
    } catch (err: unknown) {
      loadError.value = getApiErrorMessage(err)
    }
  }

  /** Menjalankan satu penyimpanan, memberi tahu hasilnya, lalu memuat ulang data */
  async function save<T>(request: () => Promise<T>, success: string): Promise<T | undefined> {
    saving.value = true
    try {
      const result = await request()
      toast.add({ title: success, color: 'success' })
      await load()
      return result
    } catch (err: unknown) {
      toast.add({ title: 'Belum tersimpan', description: getApiErrorMessage(err), color: 'error' })
      return undefined
    } finally {
      saving.value = false
    }
  }

  return { data, loadError, saving, load, save }
}

import { count } from 'drizzle-orm'
import {
  academicYears,
  blocks,
  eventPresets,
  events,
  holidays,
  holidaySyncs,
  lecturers,
  pushDeliveries,
  pushMessages,
  scheduleChanges,
  schedules,
  subjectLecturers,
  subjectPeriods,
  subjects
} from '../db/schema'

// Tabel yang merujuk dihapus lebih dulu daripada yang dirujuk. Akun pengurus dan
// perangkat penerima notifikasi sengaja tidak termasuk.
const TABLES = [
  ['antrean notifikasi', pushDeliveries],
  ['notifikasi', pushMessages],
  ['tugas dan event', events],
  ['perubahan jadwal', scheduleChanges],
  ['waktu kuliah', schedules],
  ['masa kuliah', subjectPeriods],
  ['blok', blocks],
  ['dosen pengampu', subjectLecturers],
  ['mata kuliah', subjects],
  ['dosen', lecturers],
  ['tahun ajaran', academicYears],
  ['hari libur', holidays],
  ['catatan sinkronisasi', holidaySyncs],
  ['jenis tugas dan event', eventPresets]
] as const

// Sama dengan isi bawaan dari migrasi
const DEFAULT_PRESETS = [
  { name: 'Informasi', color: '#3b82f6', icon: 'i-lucide-info' },
  { name: 'Tugas', color: '#f59e0b', icon: 'i-lucide-file-text' },
  { name: 'Ujian', color: '#ef4444', icon: 'i-lucide-clipboard-check' }
]

/** Jumlah baris per tabel yang berisi data buatan pengguna */
export async function countData(): Promise<Array<{ label: string, rows: number }>> {
  const result = []
  for (const [label, table] of TABLES) {
    if (table === eventPresets) continue
    const row = await db.select({ rows: count() }).from(table).get()
    result.push({ label, rows: row?.rows ?? 0 })
  }
  return result
}

/** Mengembalikan isi database seperti baru dimigrasi, kecuali akun pengurus */
export async function resetData(): Promise<void> {
  const [first, ...rest] = TABLES.map(([, table]) => db.delete(table))
  await db.batch([first!, ...rest, db.insert(eventPresets).values(DEFAULT_PRESETS)])
}

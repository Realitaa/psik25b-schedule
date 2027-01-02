import { count } from 'drizzle-orm'
import {
  semesters,
  blocks,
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
  ['semester', semesters],
  ['hari libur', holidays],
  ['catatan sinkronisasi', holidaySyncs]
] as const

/** Jumlah baris per tabel yang berisi data buatan pengguna */
export async function countData(): Promise<Array<{ label: string, rows: number }>> {
  const result = []
  for (const [label, table] of TABLES) {
    const row = await db.select({ rows: count() }).from(table).get()
    result.push({ label, rows: row?.rows ?? 0 })
  }
  return result
}

/** Mengembalikan isi database seperti baru dimigrasi, kecuali akun pengurus */
export async function resetData(): Promise<void> {
  const [first, ...rest] = TABLES.map(([, table]) => db.delete(table))
  await db.batch([first!, ...rest])
}

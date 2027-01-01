import type { ClassTimeInput, CreateEventDTO, TimeAndPlace } from '#shared/types'
import { formatYMDDate } from '#shared/utils/date'
import { addDays, getMonday, shiftYMD } from '#shared/utils/week'
import { academicYearService } from '../services/academic-year.service'
import { eventPresetService } from '../services/event-preset.service'
import { eventService } from '../services/event.service'
import { HOLIDAY_SOURCE, holidayService } from '../services/holiday.service'
import { lecturerService } from '../services/lecturer.service'
import { subjectService } from '../services/subject.service'
import { timetableService } from '../services/timetable.service'

const at = (timeStart: string, timeEnd: string, room: string | null = null): TimeAndPlace => ({
  timeStart,
  timeEnd,
  isOnline: room === null,
  building: room ? 'Gedung A' : null,
  floor: room ? room.slice(-1) : null,
  room
})
const weekly = (day: string, time: TimeAndPlace): ClassTimeInput => ({ day, ...time })

/**
 * Data contoh untuk pengembangan. Semua tanggal dihitung dari `today`, jadi minggu ini selalu
 * berada di awal Blok 2 dan setiap keadaan jadwal terlihat kapan pun seeder dijalankan.
 * Semuanya lewat service yang sama dengan halaman kelola, supaya aturannya ikut berlaku.
 */
export async function seedSampleData(today: Date, authorId: number | null): Promise<{ warnings: string[] }> {
  // Di akhir pekan, minggu depan yang dianggap minggu berjalan
  const monday = formatYMDDate(getMonday(today.getDay() % 6 === 0 ? addDays(today, 2) : today))
  /** Tanggal pada minggu ke-`week` dari minggu berjalan, `day` 0 = Senin */
  const inWeek = (week: number, day = 0) => shiftYMD(monday, week * 7 + day)
  const inDays = (days: number) => formatYMDDate(addDays(today, days))
  const deadline = (date: string, time = '23:59') => new Date(`${date}T${time}:00+07:00`).toISOString()

  // Semester ganjil berjalan Agustus sampai Januari
  const month = today.getMonth() + 1
  const isOdd = month >= 8 || month === 1
  const yearStart = month >= 8 ? today.getFullYear() : today.getFullYear() - 1
  const year = await academicYearService.createAcademicYear({
    yearStart,
    yearEnd: yearStart + 1,
    semester: isOdd ? 'ganjil' : 'genap',
    isCurrentActiveYear: true
  })

  const block1 = { name: 'Blok 1', startDate: inWeek(-9), endDate: inWeek(-2, 4) }
  const block2 = { name: 'Blok 2', startDate: inWeek(-1), endDate: inWeek(7, 4) }
  const [first, second] = (await timetableService.getTimetable(year.id)).blocks
  await timetableService.updateBlock(first!.id, block1)
  await timetableService.updateBlock(second!.id, block2)

  for (const [index, name] of ['Satu', 'Dua', 'Tiga'].entries()) {
    await lecturerService.createLecturer({
      name: `Dosen Contoh ${name}`,
      shortname: `DC${index + 1}`,
      nip: index === 2 ? null : `00000000000000000${index + 1}`,
      phone: index === 2 ? null : `08000000000${index + 1}`,
      simpegUrl: index === 0 ? 'https://example.com/simpeg/dosen-contoh-satu' : null
    })
  }

  async function addSubject(name: string, lecturers: string[], blockIds: Array<number | null>, times: ClassTimeInput[]) {
    const subject = await subjectService.createSubject({ academicYearId: year.id, name, lecturerShortnames: lecturers })
    const periods = await timetableService.createPeriods({ subjectId: subject.id, blockIds, times })
    return { id: subject.id, periods }
  }

  // Masih ada pertemuan setelah Blok 1 berakhir
  const dataStructures = await addSubject('Struktur Data', ['DC1'], [first!.id], [
    weekly('Senin', at('08:00', '10:30', 'Lab 1')),
    weekly('Kamis', at('13:00', '14:40', 'Lab 1'))
  ])
  await timetableService.updatePeriod(dataStructures.periods[0]!.id, { blockId: first!.id, startDate: null, endDate: inWeek(1, 3) })

  // Selesai sebelum Blok 1 berakhir
  const networks = await addSubject('Jaringan Komputer', ['DC3'], [first!.id], [weekly('Selasa', at('10:40', '12:20', 'Lab 2'))])
  await timetableService.updatePeriod(networks.periods[0]!.id, { blockId: first!.id, startDate: null, endDate: inWeek(-4, 1) })

  // Ada di kedua blok
  const web = await addSubject('Pemrograman Web', ['DC1', 'DC2'], [first!.id, second!.id], [
    weekly('Rabu', at('09:00', '11:30', 'Lab 1')),
    weekly('Jumat', at('08:00', '09:40', 'Lab 1'))
  ])

  // Selesai sebelum Blok 2 berakhir
  const databases = await addSubject('Basis Data', ['DC2'], [second!.id], [
    weekly('Selasa', at('08:00', '10:30', 'Ruang 2')),
    weekly('Kamis', at('08:00', '10:30', 'Ruang 2'))
  ])
  await timetableService.updatePeriod(databases.periods[0]!.id, { blockId: second!.id, startDate: null, endDate: inWeek(5, 3) })

  // Tiga kali seminggu
  const ai = await addSubject('Kecerdasan Buatan', ['DC3'], [second!.id], [
    weekly('Senin', at('10:40', '12:20', 'Ruang 3')),
    weekly('Rabu', at('07:10', '08:50', 'Ruang 3')),
    weekly('Jumat', at('10:00', '11:40', 'Ruang 3'))
  ])

  const statistics = await addSubject('Statistika', ['DC2'], [second!.id], [weekly('Senin', at('13:00', '15:30', 'Ruang 1'))])

  // Sepanjang semester, daring
  await addSubject('Etika Profesi', [], [null], [weekly('Rabu', at('13:00', '14:40'))])

  const { classTimes } = await timetableService.getTimetable(year.id)
  const classTimeId = (subjectId: number, day: string) => classTimes.find(c => c.subjectId === subjectId && c.day === day)!.id

  // Minggu ini: pindah ke hari lain
  await timetableService.saveChange({
    kind: 'moved',
    scheduleId: classTimeId(databases.id, 'Kamis'),
    originalDate: inWeek(0, 3),
    newDate: inWeek(0, 4),
    ...at('13:00', '15:30', 'Lab 2')
  })
  // Minggu depan: ditiadakan
  await timetableService.saveChange({ kind: 'cancelled', scheduleId: classTimeId(statistics.id, 'Senin'), originalDate: inWeek(1) })
  // Dua minggu lagi, dimajukan ke Sabtu minggu sebelumnya
  await timetableService.saveChange({
    kind: 'moved',
    scheduleId: classTimeId(databases.id, 'Selasa'),
    originalDate: inWeek(2, 1),
    newDate: inWeek(1, 5),
    ...at('09:00', '11:30', 'Ruang 2')
  })
  // Sisa pertemuan yang harinya tidak tetap
  await timetableService.saveChange({ kind: 'extra', subjectId: dataStructures.id, newDate: inWeek(2, 5), ...at('08:00', '10:00', 'Lab 1') })
  // Pindah seterusnya, mulai dua minggu lagi
  await timetableService.moveClassTimePermanently(classTimeId(statistics.id, 'Senin'), {
    from: inWeek(2),
    ...weekly('Jumat', at('13:00', '15:30', 'Ruang 1'))
  })

  const presets = await eventPresetService.getPresets()
  const addEvent = async (preset: string, event: CreateEventDTO) => {
    const found = presets.find(p => p.name === preset)
    await eventService.createEvent({
      type: preset,
      presetId: found?.id,
      color: found?.color,
      icon: found?.icon,
      authorId,
      ...event
    })
  }

  await addEvent('Tugas', {
    kind: 'task', subjectId: dataStructures.id, title: 'Latihan linked list', endDate: deadline(inDays(1)),
    description: '<p>Kerjakan <strong>nomor 1 sampai 5</strong>, lalu kumpulkan di kelas.</p>'
  })
  await addEvent('Tugas', { kind: 'task', subjectId: databases.id, title: 'Rancangan ERD perpustakaan', endDate: deadline(inDays(6)) })
  await addEvent('Tugas', { kind: 'task', subjectId: web.id, title: 'Halaman profil responsif', endDate: deadline(inDays(12), '17:00') })
  await addEvent('Tugas', { kind: 'task', subjectId: ai.id, title: 'Ringkasan materi pencarian', endDate: deadline(inDays(-5)) })

  // Di jam kuliahnya sendiri, jadi tampil sebagai satu kotak
  await addEvent('Ujian', { kind: 'event', subjectId: databases.id, title: 'UTS', eventDate: inWeek(1, 1), timeStart: '08:00', timeEnd: '10:00', place: 'Ruang 2' })
  await addEvent('Presentasi', { kind: 'event', subjectId: web.id, title: 'Presentasi proyek', eventDate: inWeek(1, 3), timeStart: '15:00', timeEnd: '16:30', place: 'Aula' })
  await addEvent('Ujian', { kind: 'event', subjectId: networks.id, title: 'UAS', eventDate: inWeek(-4, 1), timeStart: '10:40', timeEnd: '12:20', place: 'Lab 2' })

  await addEvent('Informasi', { kind: 'info', subjectId: ai.id, title: 'Bawa laptop dan charger', endDate: deadline(inDays(3)) })
  await addEvent('Informasi', { kind: 'info', subjectId: web.id, title: 'Kelompok proyek berisi empat orang' })

  // Hari libur dari API yang sama dengan tombol Sinkronkan. Gagal di sini tidak membatalkan data lain.
  const warnings: string[] = []
  for (const holidayYear of new Set([block1.startDate, block2.endDate].map(date => Number(date.slice(0, 4))))) {
    try {
      const differences = await holidayService.previewSync(holidayYear, authorId)
      if (differences.length) await holidayService.applySync(holidayYear, differences.map(d => d.date), authorId)
    } catch (err) {
      warnings.push(`Hari libur ${holidayYear} belum terisi: ${err instanceof Error ? err.message : HOLIDAY_SOURCE.name}`)
    }
  }
  return { warnings }
}

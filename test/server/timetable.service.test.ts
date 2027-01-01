import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import type { Client } from '@libsql/client'
import { academicYearService } from '../../server/services/academic-year.service'
import { eventService } from '../../server/services/event.service'
import { timetableService as service } from '../../server/services/timetable.service'
import { buildWeek, parseYMD } from '../../shared/utils/week'
import { useTestDatabase } from '../helpers/database'

const lab = { isOnline: false, building: null, floor: null, room: 'Lab 1' }
const tuesday = { ...lab, day: 'Selasa', timeStart: '08:00', timeEnd: '10:30' }
const thursday = { ...lab, day: 'Kamis', timeStart: '13:00', timeEnd: '15:30' }

// Memakai SQLite sungguhan, jadi kueri dan batasan tabelnya ikut teruji
describe('TimetableService', () => {
  let client: Client

  beforeEach(async () => {
    client = await useTestDatabase()
    await academicYearService.createAcademicYear({ yearStart: 2026, yearEnd: 2027, semester: 'ganjil', isCurrentActiveYear: true })
    await client.execute('INSERT INTO subjects (id, academic_year_id, name) VALUES (1, 1, \'Basis Data\')')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    client.close()
  })

  async function setBlockDates() {
    await service.updateBlock(1, { name: 'Blok 1', startDate: '2026-09-07', endDate: '2026-10-30' })
    await service.updateBlock(2, { name: 'Blok 2', startDate: '2026-11-02', endDate: '2026-12-25' })
  }
  const week = async (monday: string) =>
    buildWeek(await service.getTimetable(1), parseYMD(monday)).map(s => `${s.date} ${s.state}`)

  it('gives a new semester two blocks without dates', async () => {
    const { blocks } = await service.getTimetable(1)
    expect(blocks.map(b => [b.name, b.startDate])).toEqual([['Blok 1', null], ['Blok 2', null]])
  })

  it('rejects overlapping or reversed block dates', async () => {
    await service.updateBlock(1, { name: 'Blok 1', startDate: '2026-09-07', endDate: '2026-10-30' })
    await expect(service.updateBlock(2, { name: 'Blok 2', startDate: '2026-10-30', endDate: '2026-12-25' })).rejects.toThrow('bertumpuk dengan Blok 1')
    await expect(service.updateBlock(2, { name: 'Blok 2', startDate: '2026-12-25', endDate: '2026-11-02' })).rejects.toThrow('setelah tanggal mulai')
  })

  it('adds a subject with several weekly meetings to both blocks at once', async () => {
    await setBlockDates()
    await service.createPeriods({ subjectId: 1, blockIds: [1, 2], times: [tuesday, thursday] })
    expect(await week('2026-10-26')).toEqual(['2026-10-27 normal', '2026-10-29 normal'])
    expect(await week('2026-11-02')).toEqual(['2026-11-03 normal', '2026-11-05 normal'])
    await expect(service.createPeriods({ subjectId: 1, blockIds: [1], times: [] })).rejects.toThrow('sudah ada di Blok 1')
  })

  it('asks for block dates first, and protects blocks in use', async () => {
    await expect(service.createPeriods({ subjectId: 1, blockIds: [1], times: [] })).rejects.toThrow('Isi dulu tanggal Blok 1')
    await setBlockDates()
    const [period] = await service.createPeriods({ subjectId: 1, blockIds: [1], times: [tuesday] })
    await expect(service.deleteBlock(1)).rejects.toThrow('masih punya mata kuliah')
    await service.deletePeriod(period!.id)
    await service.deleteBlock(1)
    expect((await service.getTimetable(1)).classTimes).toEqual([])
  })

  it('extends a subject past its block and ends it early', async () => {
    await setBlockDates()
    const [period] = await service.createPeriods({ subjectId: 1, blockIds: [1], times: [tuesday] })
    await service.updatePeriod(period!.id, { blockId: 1, startDate: null, endDate: '2026-11-10' })
    expect(await week('2026-11-09')).toEqual(['2026-11-10 normal'])
    await service.updatePeriod(period!.id, { blockId: 1, startDate: null, endDate: '2026-10-13' })
    expect(await week('2026-10-19')).toEqual([])
    await expect(service.updatePeriod(period!.id, { blockId: 1, startDate: null, endDate: '2026-09-01' })).rejects.toThrow('setelah tanggal mulai')
  })

  it('moves one meeting earlier, replaces that change, and undoes it', async () => {
    await setBlockDates()
    await service.createPeriods({ subjectId: 1, blockIds: [2], times: [tuesday, thursday] })
    const time = { ...lab, timeStart: '09:00', timeEnd: '11:00' }
    await service.saveChange({ kind: 'moved', scheduleId: 1, originalDate: '2026-11-17', newDate: '2026-11-13', ...time })
    expect(await week('2026-11-09')).toEqual(['2026-11-10 normal', '2026-11-12 normal', '2026-11-13 moved'])
    expect(await week('2026-11-16')).toEqual(['2026-11-17 away', '2026-11-19 normal'])

    const replaced = await service.saveChange({ kind: 'cancelled', scheduleId: 1, originalDate: '2026-11-17' })
    expect((await service.getTimetable(1)).changes).toHaveLength(1)
    expect(await week('2026-11-09')).toEqual(['2026-11-10 normal', '2026-11-12 normal'])

    await service.deleteChange(replaced.id)
    expect(await week('2026-11-16')).toEqual(['2026-11-17 normal', '2026-11-19 normal'])
  })

  it('refuses to change a meeting that does not exist', async () => {
    await setBlockDates()
    await service.createPeriods({ subjectId: 1, blockIds: [2], times: [tuesday] })
    await expect(service.saveChange({ kind: 'cancelled', scheduleId: 1, originalDate: '2026-11-18' })).rejects.toThrow('Tidak ada pertemuan pada 18 Nov')
    await expect(service.saveChange({ kind: 'cancelled', scheduleId: 1, originalDate: '2026-10-27' })).rejects.toThrow('Tidak ada pertemuan')
  })

  it('moves permanently while keeping past weeks and past changes', async () => {
    await setBlockDates()
    await service.createPeriods({ subjectId: 1, blockIds: [2], times: [tuesday] })
    await service.saveChange({ kind: 'cancelled', scheduleId: 1, originalDate: '2026-11-10' })
    await service.saveChange({ kind: 'cancelled', scheduleId: 1, originalDate: '2026-11-24' })
    await service.moveClassTimePermanently(1, { ...thursday, day: 'Jumat', from: '2026-11-17' })

    expect(await week('2026-11-02')).toEqual(['2026-11-03 normal'])
    expect(await week('2026-11-09')).toEqual(['2026-11-10 skipped'])
    expect(await week('2026-11-16')).toEqual(['2026-11-20 normal'])
    expect(await week('2026-11-23')).toEqual(['2026-11-27 normal'])
    await expect(service.moveClassTimePermanently(1, { ...thursday, from: '2027-01-05' })).rejects.toThrow('sudah selesai')
  })

  it('turns one meeting online at its own time, but refuses a change that changes nothing', async () => {
    await setBlockDates()
    await service.createPeriods({ subjectId: 1, blockIds: [2], times: [tuesday] })
    const same = { kind: 'moved' as const, scheduleId: 1, originalDate: '2026-11-17', newDate: '2026-11-17', timeStart: '08:00', timeEnd: '10:30' }
    await expect(service.saveChange({ ...same, ...lab })).rejects.toThrow('Belum ada yang berubah')
    await service.saveChange({ ...same, ...lab, isOnline: true })
    expect(await week('2026-11-16')).toEqual(['2026-11-17 adjusted'])
  })

  it('refuses every way to put two classes at the same time', async () => {
    await setBlockDates()
    await client.execute('INSERT INTO subjects (id, academic_year_id, name) VALUES (2, 1, \'Algoritma\')')
    await service.createPeriods({ subjectId: 1, blockIds: [2], times: [tuesday] }) // waktu kuliah 1
    const [algorithms] = await service.createPeriods({ subjectId: 2, blockIds: [1], times: [tuesday, thursday] }) // 2 dan 3
    const before = await service.getTimetable(1)
    const at = (time: typeof tuesday) => ({ timeStart: time.timeStart, timeEnd: time.timeEnd, ...lab })
    const message = /^Bertabrakan: /

    // Tambah ke blok, tambah waktu, betulkan, dan perpanjang masa kuliah
    await expect(service.createPeriods({ subjectId: 2, blockIds: [2], times: [tuesday] })).rejects.toThrow(message)
    await expect(service.createPeriods({ subjectId: 2, blockIds: [2], times: [thursday, thursday] })).rejects.toThrow(message)
    await expect(service.createClassTime(1, { ...tuesday, timeStart: '10:00', timeEnd: '12:00' })).rejects.toThrow(message)
    await expect(service.updateClassTime(2, thursday)).rejects.toThrow(message)
    await expect(service.updatePeriod(algorithms!.id, { blockId: 1, startDate: null, endDate: '2026-11-10' })).rejects.toThrow(
      'Bertabrakan: Basis Data 08.00-10.30 dan Algoritma 08.00-10.30 pada Selasa, 3 Nov, dan 1 pertemuan lain'
    )
    expect(await service.getTimetable(1)).toEqual(before)

    // Masa kuliah yang hanya bentrok di Kamis tetap boleh, lalu pindah sekali dan seterusnya ditolak
    await service.deleteClassTime(2)
    await service.updatePeriod(algorithms!.id, { blockId: 1, startDate: null, endDate: '2026-11-12' })
    await expect(service.saveChange({ kind: 'moved', scheduleId: 1, originalDate: '2026-11-10', newDate: '2026-11-12', ...at(thursday) })).rejects.toThrow(message)
    await expect(service.saveChange({ kind: 'extra', subjectId: 1, newDate: '2026-11-05', ...at(thursday) })).rejects.toThrow(message)
    await expect(service.moveClassTimePermanently(1, { ...thursday, from: '2026-11-03' })).rejects.toThrow(message)
    await service.moveClassTimePermanently(1, { ...thursday, from: '2026-11-17' })
  })

  it('swaps two classes by cancelling one first, and protects the original time afterwards', async () => {
    await setBlockDates()
    await client.execute('INSERT INTO subjects (id, academic_year_id, name) VALUES (2, 1, \'Algoritma\')')
    await service.createPeriods({ subjectId: 1, blockIds: [2], times: [tuesday] })
    await service.createPeriods({ subjectId: 2, blockIds: [2], times: [thursday] })
    const toThursday = { kind: 'moved' as const, scheduleId: 1, originalDate: '2026-11-17', newDate: '2026-11-19', ...lab, timeStart: '13:00', timeEnd: '15:30' }

    await service.saveChange({ kind: 'cancelled', scheduleId: 2, originalDate: '2026-11-19' })
    const moved = await service.saveChange(toThursday)
    const swapped = await service.saveChange({ kind: 'moved', scheduleId: 2, originalDate: '2026-11-19', newDate: '2026-11-17', ...lab, timeStart: '08:00', timeEnd: '10:30' })

    await expect(service.deleteChange(swapped.id)).rejects.toThrow('Bertabrakan')
    await expect(service.deleteChange(moved.id)).rejects.toThrow('Bertabrakan')
  })

  it('adds a one-time meeting and checks the time', async () => {
    const extra = { kind: 'extra' as const, subjectId: 1, newDate: '2026-12-29', ...lab, timeStart: '08:00', timeEnd: '10:00' }
    await service.saveChange(extra)
    await service.saveChange({ ...extra, timeStart: '10:00', timeEnd: '12:00' })
    await expect(service.saveChange(extra)).rejects.toThrow('Bertabrakan')
    expect(await week('2026-12-28')).toEqual(['2026-12-29 extra', '2026-12-29 extra'])
    await expect(service.saveChange({ ...extra, timeEnd: '08:00' })).rejects.toThrow('Jam selesai')
  })

  it('keeps tasks and events per subject, also after they pass', async () => {
    await eventService.createEvent({ subjectId: 1, kind: 'task', title: 'Lama', endDate: '2020-01-01T00:00:00.000Z', description: '<p>isi</p>', place: 'diabaikan' })
    const event = await eventService.createEvent({ subjectId: 1, kind: 'event', title: 'UTS', eventDate: '2026-11-20', timeStart: '09:00', timeEnd: '11:00', place: 'Aula' })
    await expect(eventService.createEvent({ subjectId: 1, kind: 'event', title: 'UAS' })).rejects.toThrow('Tanggal event wajib diisi')
    await expect(eventService.createEvent({ subjectId: 99, kind: 'task', title: 'X' })).rejects.toThrow('Mata kuliah tidak ditemukan')

    const events = await eventService.getEvents(1)
    expect(events.map(e => [e.title, e.subject?.name, e.place, e.description])).toEqual([
      ['Lama', 'Basis Data', null, null],
      ['UTS', 'Basis Data', 'Aula', null]
    ])
    expect((await eventService.updateEvent(event.id, { title: 'UTS susulan' })).eventDate).toBe('2026-11-20')
    expect((await eventService.getEventById(1)).description).toBe('<p>isi</p>')
  })
})

import type {
  BlockSelect,
  ClassTimeInput,
  ClassTimeSelect,
  EventSelect,
  ScheduleChangeSelect,
  SubjectPeriodSelect,
  TimeAndPlace,
  Timetable
} from '../types'
import { DAYS_LIST, formatIndonesianDate, formatYMDDate, timeToMinutes } from './date'

/**
 * - normal: pertemuan rutin
 * - moved: jadwal pengganti dari pertemuan yang dipindah
 * - extra: kuliah tambahan satu kali
 * - away: pertemuan rutin yang dipindah ke waktu lain
 * - skipped: pertemuan rutin yang ditiadakan
 * - adjusted: waktunya tetap atau hanya bergeser sedikit, misalnya jadi daring
 * - event: ujian, presentasi, dan sejenisnya yang punya jam
 */
export type WeekSlotState = 'normal' | 'moved' | 'extra' | 'away' | 'skipped' | 'adjusted' | 'event'

export interface WeekSlot extends TimeAndPlace {
  key: string
  state: WeekSlotState
  subjectId: number
  name: string
  date: string // YYYY-MM-DD
  dayIndex: number // 0 = Senin
  classTimeId?: number
  change?: ScheduleChangeSelect
  /** Untuk `away`: waktu penggantinya. Untuk `moved`: waktu asalnya. */
  related?: { date: string, timeStart: string }
  /** Untuk `adjusted`: apa yang berbeda dari jadwal biasanya */
  adjustment?: string
  /** Nama blok asal bila pertemuan ini berlangsung setelah bloknya selesai */
  carriedFrom?: string
  event?: EventSelect
}

export interface DateRange {
  start: string | null
  end: string | null
}

export interface SemesterWeek {
  number: number
  monday: string // YYYY-MM-DD
  block: BlockSelect | null
}

export const SUBJECT_TAPE_COUNT = 7

// Tanggal -------------------------------------------------------------------

export function addDays(date: Date, amount: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  result.setDate(result.getDate() + amount)
  return result
}

export function getMonday(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7))
}

export function parseYMD(ymd: string): Date {
  const [year = 0, month = 1, day = 1] = ymd.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function shiftYMD(ymd: string, amount: number): string {
  return formatYMDDate(addDays(parseYMD(ymd), amount))
}

export function getDayName(ymd: string): string {
  return DAYS_LIST[(parseYMD(ymd).getDay() + 6) % 7]!
}

export function formatShortDate(ymd: string): string {
  const date = parseYMD(ymd)
  return formatIndonesianDate(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12), { day: 'numeric', month: 'short' })
}

// Masa berlaku ----------------------------------------------------------------

const later = (a: string | null, b: string | null) => !a ? b : !b ? a : a > b ? a : b
const earlier = (a: string | null, b: string | null) => !a ? b : !b ? a : a < b ? a : b

export function getPeriodRange(period: SubjectPeriodSelect | undefined, blocks: BlockSelect[]): DateRange {
  const block = blocks.find(b => b.id === period?.blockId)
  return {
    start: period?.startDate ?? block?.startDate ?? null,
    end: period?.endDate ?? block?.endDate ?? null
  }
}

export function getClassTimeRange(classTime: ClassTimeSelect, timetable: Pick<Timetable, 'blocks' | 'periods'>): DateRange {
  const range = getPeriodRange(timetable.periods.find(p => p.id === classTime.periodId), timetable.blocks)
  return {
    start: later(range.start, classTime.validFrom),
    end: earlier(range.end, classTime.validUntil)
  }
}

export function isInRange(date: string, range: DateRange): boolean {
  return (!range.start || date >= range.start) && (!range.end || date <= range.end)
}

// Mingguan ------------------------------------------------------------------

export function isLiveSlot(slot: WeekSlot): boolean {
  return slot.state !== 'away' && slot.state !== 'skipped'
}

/** Dipindah di hari yang sama dan jamnya masih beririsan, jadi bukan dua pertemuan */
function isAdjustment(change: ScheduleChangeSelect, origin: ClassTimeSelect): boolean {
  return change.kind === 'moved'
    && change.newDate === change.originalDate
    && overlaps({ timeStart: change.timeStart || origin.timeStart, timeEnd: change.timeEnd || origin.timeEnd }, origin)
}

function describeAdjustment(change: ScheduleChangeSelect, origin: ClassTimeSelect): string {
  const place = change.isOnline !== origin.isOnline
    ? change.isOnline ? 'Jadi daring' : 'Jadi tatap muka'
    : formatPlace(change) !== formatPlace(origin) ? 'Ganti ruang' : ''
  const time = change.timeStart !== origin.timeStart || change.timeEnd !== origin.timeEnd
    ? `semula ${formatClockRange(origin)}`
    : ''
  const label = [place, time].filter(Boolean).join(', ')
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function overlaps(a: { timeStart: string, timeEnd: string }, b: { timeStart: string, timeEnd: string }): boolean {
  return timeToMinutes(a.timeStart) < timeToMinutes(b.timeEnd) && timeToMinutes(a.timeEnd) > timeToMinutes(b.timeStart)
}

export function buildWeek(timetable: Timetable, monday: Date, events: EventSelect[] = []): WeekSlot[] {
  const dates = DAYS_LIST.map((_, i) => formatYMDDate(addDays(monday, i)))
  const names = new Map(timetable.subjects.map(s => [s.id, s.name]))
  const classTimes = new Map(timetable.classTimes.map(c => [c.id, c]))
  const nameOf = (id: number) => names.get(id) || 'Mata kuliah'
  const slots: WeekSlot[] = []

  const getCarriedFrom = (classTime: ClassTimeSelect, date: string) => {
    const period = timetable.periods.find(p => p.id === classTime.periodId)
    const block = timetable.blocks.find(b => b.id === period?.blockId)
    return block?.endDate && date > block.endDate ? block.name : undefined
  }

  for (const classTime of timetable.classTimes) {
    const dayIndex = DAYS_LIST.indexOf(classTime.day)
    const date = dates[dayIndex]
    if (!date || !isInRange(date, getClassTimeRange(classTime, timetable))) continue

    const change = timetable.changes.find(c => c.scheduleId === classTime.id && c.originalDate === date)
    if (change && isAdjustment(change, classTime)) continue // ditampilkan sekali saja, di bawah

    slots.push({
      ...pickTimeAndPlace(classTime),
      key: `${classTime.id}-${date}`,
      state: !change ? 'normal' : change.kind === 'cancelled' ? 'skipped' : 'away',
      subjectId: classTime.subjectId,
      name: nameOf(classTime.subjectId),
      date,
      dayIndex,
      classTimeId: classTime.id,
      change,
      related: change?.kind === 'moved' && change.newDate
        ? { date: change.newDate, timeStart: change.timeStart || classTime.timeStart }
        : undefined,
      carriedFrom: getCarriedFrom(classTime, date)
    })
  }

  for (const change of timetable.changes) {
    const date = change.newDate
    const dayIndex = date ? dates.indexOf(date) : -1
    if (!date || dayIndex === -1 || change.kind === 'cancelled') continue

    const origin = change.scheduleId ? classTimes.get(change.scheduleId) : undefined
    // Pertemuan asalnya tidak ada lagi, misalnya karena mata kuliahnya diakhiri lebih cepat
    if (change.kind === 'moved' && (!origin || !change.originalDate || !isInRange(change.originalDate, getClassTimeRange(origin, timetable)))) continue

    slots.push({
      timeStart: change.timeStart || origin?.timeStart || '',
      timeEnd: change.timeEnd || origin?.timeEnd || '',
      isOnline: change.isOnline,
      building: change.building,
      floor: change.floor,
      room: change.room,
      key: `change-${change.id}`,
      state: origin && isAdjustment(change, origin) ? 'adjusted' : change.kind,
      adjustment: origin && describeAdjustment(change, origin),
      subjectId: change.subjectId,
      name: nameOf(change.subjectId),
      date,
      dayIndex,
      classTimeId: origin?.id,
      change,
      related: origin && change.originalDate ? { date: change.originalDate, timeStart: origin.timeStart } : undefined,
      carriedFrom: origin ? getCarriedFrom(origin, date) : undefined
    })
  }

  for (const event of events) {
    const dayIndex = event.eventDate ? dates.indexOf(event.eventDate) : -1
    if (event.kind !== 'event' || dayIndex === -1 || !event.timeStart || !names.has(event.subjectId)) continue

    // Ujian di jam kuliahnya sendiri cukup satu kotak, dengan nama ujiannya
    const end = event.timeEnd || event.timeStart
    const meeting = slots.find(s =>
      s.subjectId === event.subjectId && s.date === event.eventDate && !s.event && isLiveSlot(s)
      && s.timeStart <= event.timeStart! && s.timeEnd >= end
    )
    if (meeting) {
      meeting.event = event
      meeting.name = `${event.title} ${meeting.name}`
      continue
    }

    slots.push({
      key: `event-${event.id}`,
      state: 'event',
      subjectId: event.subjectId,
      name: `${event.title} ${nameOf(event.subjectId)}`,
      date: event.eventDate!,
      dayIndex,
      timeStart: event.timeStart,
      timeEnd: end,
      isOnline: false,
      building: null,
      floor: null,
      room: event.place,
      event
    })
  }

  return slots.sort((a, b) => a.dayIndex - b.dayIndex || timeToMinutes(a.timeStart) - timeToMinutes(b.timeStart))
}

/** Kuliah dan event yang belum selesai, dari sekarang sampai akhir minggu depan */
export function getUpcomingSlots(timetable: Timetable, now: Date, events: EventSelect[] = []): WeekSlot[] {
  const monday = getMonday(now)
  const today = formatYMDDate(now)
  const minutes = now.getHours() * 60 + now.getMinutes()

  return [...buildWeek(timetable, monday, events), ...buildWeek(timetable, addDays(monday, 7), events)].filter(slot =>
    isLiveSlot(slot) && (slot.date > today || (slot.date === today && timeToMinutes(slot.timeEnd) >= minutes))
  )
}

/** Semua minggu semester. Kosong bila belum ada blok yang bertanggal. */
export function getSemesterWeeks(timetable: Timetable): SemesterWeek[] {
  const dated = timetable.blocks.filter(b => b.startDate && b.endDate)
  if (dated.length === 0) return []

  const starts = [...dated.map(b => b.startDate!), ...timetable.periods.flatMap(p => p.startDate || [])].sort()
  const ends = [
    ...dated.map(b => b.endDate!),
    // Masa kuliah tanpa blok tidak memperpanjang semester
    ...timetable.periods.flatMap(p => p.blockId && p.endDate ? p.endDate : []),
    ...timetable.changes.flatMap(c => c.newDate || [])
  ].sort()

  const weeks: SemesterWeek[] = []
  let monday = formatYMDDate(getMonday(parseYMD(starts[0]!)))
  const last = ends.at(-1)!
  // 60 minggu: pengaman bila ada tanggal yang salah ketik
  while (monday <= last && weeks.length < 60) {
    const sunday = shiftYMD(monday, 6)
    weeks.push({
      number: weeks.length + 1,
      monday,
      block: dated.find(b => b.startDate! <= sunday && b.endDate! >= monday) || null
    })
    monday = shiftYMD(monday, 7)
  }
  return weeks
}

export interface Collision {
  key: string
  date: string
  slots: [WeekSlot, WeekSlot]
}

/** Semua pasangan kuliah yang jamnya bertabrakan sepanjang semester. Event tidak dihitung. */
export function findCollisions(timetable: Timetable): Collision[] {
  const dates = [
    ...timetable.blocks.flatMap(b => [b.startDate, b.endDate]),
    ...timetable.periods.flatMap(p => [p.startDate, p.endDate]),
    ...timetable.classTimes.flatMap(c => [c.validFrom, c.validUntil]),
    ...timetable.changes.flatMap(c => [c.originalDate, c.newDate])
  ].filter((date): date is string => Boolean(date)).sort()

  // Jadwal tanpa batas tanggal sama setiap minggu, jadi cukup satu minggu lebih di kedua ujungnya
  const first = formatYMDDate(addDays(getMonday(parseYMD(dates[0] || '2026-01-05')), -7))
  const last = shiftYMD(dates.at(-1) || '2026-01-05', 7)

  const result: Collision[] = []
  let monday = first
  for (let i = 0; monday <= last && i < 80; i++) {
    const slots = buildWeek(timetable, parseYMD(monday)).filter(isLiveSlot)
    for (const [index, slot] of slots.entries()) {
      for (const other of slots.slice(index + 1)) {
        if (slot.date !== other.date || !overlaps(slot, other)) continue
        const describe = (s: WeekSlot) => `${s.key}@${s.timeStart}-${s.timeEnd}`
        result.push({ key: [describe(slot), describe(other)].sort().join('|'), date: slot.date, slots: [slot, other] })
      }
    }
    monday = shiftYMD(monday, 7)
  }
  return result
}

/** Tabrakan yang baru muncul karena sebuah perubahan. Yang sudah ada sebelumnya tidak menghalangi. */
export function findNewCollisions(before: Timetable, after: Timetable): Collision[] {
  const known = new Set(findCollisions(before).map(c => c.key))
  return findCollisions(after).filter(c => !known.has(c.key))
}

/** Jadwal seandainya perubahan satu pertemuan ini disimpan */
export function applyChange(timetable: Timetable, change: Omit<ScheduleChangeSelect, 'id'>): Timetable {
  return {
    ...timetable,
    changes: [
      ...timetable.changes.filter(c => !change.scheduleId || c.scheduleId !== change.scheduleId || c.originalDate !== change.originalDate),
      { ...change, id: -1 }
    ]
  }
}

/** Jadwal seandainya pindah permanen ini disimpan. Riwayatnya memakai id negatif. */
export function applyPermanentMove(timetable: Timetable, classTime: ClassTimeSelect, from: string, next: ClassTimeInput): Timetable {
  const plan = planPermanentMove(classTime, timetable, from, next)
  if (!plan) return timetable
  return {
    ...timetable,
    classTimes: [
      ...timetable.classTimes.filter(c => c.id !== classTime.id),
      plan.updated,
      ...(plan.history ? [{ ...plan.history, id: -classTime.id }] : [])
    ],
    changes: timetable.changes
      .filter(c => c.scheduleId !== classTime.id || c.originalDate! < plan.monday)
      .map(c => c.scheduleId === classTime.id && plan.history ? { ...c, scheduleId: -classTime.id } : c)
  }
}

/**
 * Pindah permanen mulai minggu tertentu. Baris lama dipakai untuk jadwal baru, dan salinannya
 * (`history`) menyimpan minggu-minggu sebelumnya. `null` bila masa kuliahnya sudah selesai.
 */
export function planPermanentMove(
  classTime: ClassTimeSelect,
  timetable: Pick<Timetable, 'blocks' | 'periods'>,
  from: string,
  next: ClassTimeInput
): { updated: ClassTimeSelect, history: ClassTimeSelect | null, monday: string } | null {
  const monday = formatYMDDate(getMonday(parseYMD(from)))
  const range = getClassTimeRange(classTime, timetable)
  if (range.end && range.end < monday) return null

  const hasPast = !range.start || range.start < monday
  return {
    monday,
    updated: { ...classTime, ...next, validFrom: hasPast ? monday : classTime.validFrom },
    history: hasPast ? { ...classTime, validUntil: shiftYMD(monday, -1) } : null
  }
}

/** Membagi pertemuan yang jamnya bertabrakan ke kolom berdampingan */
export function assignLanes(slots: WeekSlot[]): Map<string, { lane: number, lanes: number }> {
  const result = new Map<string, { lane: number, lanes: number }>()
  const sorted = [...slots].sort((a, b) => timeToMinutes(a.timeStart) - timeToMinutes(b.timeStart))
  let cluster: { key: string, lane: number }[] = []
  let laneEnds: number[] = []

  const flush = () => {
    for (const item of cluster) result.set(item.key, { lane: item.lane, lanes: laneEnds.length })
    cluster = []
    laneEnds = []
  }

  for (const slot of sorted) {
    const start = timeToMinutes(slot.timeStart)
    const end = Math.max(timeToMinutes(slot.timeEnd), start + 45)
    if (laneEnds.length > 0 && laneEnds.every(laneEnd => laneEnd <= start)) flush()
    const free = laneEnds.findIndex(laneEnd => laneEnd <= start)
    const lane = free === -1 ? laneEnds.length : free
    laneEnds[lane] = end
    cluster.push({ key: slot.key, lane })
  }
  flush()

  return result
}

// Tampilan ------------------------------------------------------------------

/** Warna tetap per mata kuliah, berurutan menurut id */
export function getSubjectTapes(subjects: { id: number }[]): Map<number, string> {
  const ids = subjects.map(s => s.id).sort((a, b) => a - b)
  return new Map(ids.map((id, i) => [id, `var(--tape-${(i % SUBJECT_TAPE_COUNT) + 1})`]))
}

export function pickTimeAndPlace(source: TimeAndPlace): TimeAndPlace {
  const { timeStart, timeEnd, isOnline, building, floor, room } = source
  return { timeStart, timeEnd, isOnline, building, floor, room }
}

export function formatClock(time?: string | null): string {
  return time ? time.replace(':', '.') : '–'
}

export function formatClockRange(source: { timeStart: string, timeEnd: string }): string {
  return source.timeStart === source.timeEnd
    ? formatClock(source.timeStart)
    : `${formatClock(source.timeStart)}–${formatClock(source.timeEnd)}`
}

type Place = Pick<TimeAndPlace, 'isOnline' | 'building' | 'floor' | 'room'>

/** Nama tempat singkat untuk judul dan kotak jadwal */
export function formatShortPlace(source: Place): string {
  if (source.isOnline) return 'Daring'
  if (source.room) return /^\d/.test(source.room) ? `Ruang ${source.room}` : source.room
  return source.building || 'Tempat belum ditentukan'
}

/** Tempat lengkap: ruang, gedung, lantai */
export function formatPlace(source: Place): string {
  if (source.isOnline || (!source.room && !source.floor)) return formatShortPlace(source)
  const floor = source.floor && /^\d+$/.test(source.floor) ? `lantai ${source.floor}` : source.floor
  return [source.room ? formatShortPlace(source) : null, source.building, floor].filter(Boolean).join(', ')
}

/** Potongan kalimat, misalnya "13.00 di Lab 2" atau "13.00 daring" */
export function formatTimeAndPlace(source: TimeAndPlace, time = source.timeStart): string {
  if (source.isOnline) return `${formatClock(time)} daring`
  if (!source.room && !source.building) return formatClock(time)
  return `${formatClock(time)} di ${formatShortPlace(source)}`
}

/** "Selasa", atau "Selasa 17 Nov" bila di minggu lain */
function formatRelatedDay(slot: WeekSlot, date: string): string {
  const sameWeek = formatYMDDate(getMonday(parseYMD(date))) === formatYMDDate(getMonday(parseYMD(slot.date)))
  return sameWeek ? getDayName(date) : `${getDayName(date)} ${formatShortDate(date)}`
}

export function getSlotLabel(slot: WeekSlot): string {
  const { state, related, carriedFrom, event } = slot
  switch (state) {
    case 'away': return related ? `Pindah ke ${formatRelatedDay(slot, related.date)} ${formatClock(related.timeStart)}` : 'Dipindah'
    case 'moved': return related ? `Dari ${formatRelatedDay(slot, related.date)} ${formatClock(related.timeStart)}` : 'Jadwal pengganti'
    case 'extra': return 'Hanya sekali'
    case 'skipped': return 'Ditiadakan'
    case 'event': return event?.type || 'Event'
    case 'adjusted': return slot.adjustment || 'Diubah'
    default: return carriedFrom ? `Lanjutan ${carriedFrom}` : ''
  }
}

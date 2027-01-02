import { z } from 'zod'
import { DAYS_LIST } from '#shared/utils/date'
import { MAX_DESCRIPTION_LENGTH } from '#shared/utils/event'
import { ALL_PUSH_TOPICS } from '#shared/utils/push'

export const dateSchema = z.iso.date('Tanggal tidak valid')
export const timeSchema = z.string('Jam wajib diisi').regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Jam harus berformat 08:00')

export const timeAndPlaceSchema = z.object({
  timeStart: timeSchema,
  timeEnd: timeSchema,
  isOnline: z.boolean(),
  building: z.string().nullable(),
  floor: z.string().nullable(),
  room: z.string().nullable()
})

export const classTimeSchema = timeAndPlaceSchema.extend({
  day: z.string().refine(day => DAYS_LIST.includes(day), 'Hari tidak valid')
})

export const blockSchema = z.object({
  name: z.string('Nama blok wajib diisi').trim().min(1, 'Nama blok wajib diisi'),
  startDate: dateSchema,
  endDate: dateSchema
})

export const changeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('cancelled'), scheduleId: z.number().int(), originalDate: dateSchema }),
  timeAndPlaceSchema.extend({ kind: z.literal('moved'), scheduleId: z.number().int(), originalDate: dateSchema, newDate: dateSchema }),
  timeAndPlaceSchema.extend({ kind: z.literal('extra'), subjectId: z.number('Mata kuliah wajib dipilih').int(), newDate: dateSchema })
])

export const eventSchema = z.object({
  subjectId: z.number('Mata kuliah wajib dipilih').int(),
  kind: z.enum(['task', 'event', 'info']),
  title: z.string('Judul wajib diisi').trim().min(1, 'Judul wajib diisi'),
  description: z.string().max(MAX_DESCRIPTION_LENGTH, 'Rinciannya terlalu panjang').nullable().optional(),
  color: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  endDate: z.iso.datetime('Batas waktu tidak valid').nullable().optional(),
  eventDate: dateSchema.nullable().optional(),
  timeStart: timeSchema.nullable().optional(),
  timeEnd: timeSchema.nullable().optional(),
  place: z.string().nullable().optional()
})

/** Apakah pengurus ingin memberi tahu perangkat yang mendaftar */
export const notifySchema = z.object({ notify: z.boolean().default(false) })

export const pushDeviceSchema = z.object({
  fid: z.string('Perangkat tidak dikenali').regex(/^[\w-]{22}$/, 'Perangkat tidak dikenali'),
  topics: z.array(z.enum(ALL_PUSH_TOPICS, 'Jenis notifikasi tidak dikenal')).max(ALL_PUSH_TOPICS.length)
})

/** Tampil sebagai tautan untuk semua orang, jadi hanya http dan https yang diterima */
export const webUrlSchema = z.string().trim().pipe(z.url({
  protocol: /^https?$/,
  error: 'Tautan harus lengkap, misalnya https://simpeg.kampus.ac.id/...'
}))

export const semesterNumberSchema = z.number('Nomor semester wajib diisi').int('Nomor semester harus bilangan bulat').min(1, 'Nomor semester minimal 1').max(20, 'Nomor semester maksimal 20')

export const holidaySchema = z.object({
  date: dateSchema,
  name: z.string('Nama hari libur wajib diisi').trim().min(1, 'Nama hari libur wajib diisi'),
  type: z.enum(['holiday', 'leave'])
})

export const holidayYearSchema = z.number('Tahun tidak valid').int().min(2020, 'Tahun tidak valid').max(2100, 'Tahun tidak valid')

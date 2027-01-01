import { sqliteTable, text, integer, primaryKey, uniqueIndex, index, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core'
import { sql } from 'drizzle-orm'
import type { PushTopic } from '#shared/types'

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  password: text('password').notNull(),
  name: text('name'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
})

export const academicYears = sqliteTable('academic_years', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  yearStart: integer('year_start').notNull(),
  yearEnd: integer('year_end').notNull(),
  semester: text('semester', { enum: ['ganjil', 'genap'] }).notNull(),
  isCurrentActiveYear: integer('is_current_active_year', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
}, table => [
  uniqueIndex('academic_years_unique_idx').on(table.yearStart, table.yearEnd, table.semester)
])

export const lecturers = sqliteTable('lecturers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  shortname: text('shortname').notNull().unique(),
  nip: text('nip'),
  phone: text('phone'),
  simpegUrl: text('simpeg_url'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
})

export const subjects = sqliteTable('subjects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  academicYearId: integer('academic_year_id').references(() => academicYears.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
})

export const subjectLecturers = sqliteTable('subject_lecturers', {
  subjectId: integer('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  lecturerId: integer('lecturer_id').notNull().references(() => lecturers.id, { onDelete: 'cascade' })
}, table => [
  primaryKey({ columns: [table.subjectId, table.lecturerId] })
])

export const blocks = sqliteTable('blocks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  academicYearId: integer('academic_year_id').notNull().references(() => academicYears.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  startDate: text('start_date'), // YYYY-MM-DD
  endDate: text('end_date'), // YYYY-MM-DD
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
})

// Masa kuliah sebuah mata kuliah di satu blok. Tanggal kosong berarti mengikuti blok,
// blok kosong berarti sepanjang semester.
export const subjectPeriods = sqliteTable('subject_periods', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  subjectId: integer('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  blockId: integer('block_id').references(() => blocks.id, { onDelete: 'restrict' }),
  startDate: text('start_date'), // YYYY-MM-DD
  endDate: text('end_date'), // YYYY-MM-DD
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
}, table => [
  uniqueIndex('subject_periods_unique_idx').on(table.subjectId, table.blockId)
])

// Satu baris = satu waktu kuliah rutin per minggu.
// Kolom type, parentScheduleId, status, skippedUntil, dan endDate adalah peninggalan model lama:
// masih ada supaya versi yang sedang berjalan tidak rusak saat deploy, tetapi tidak lagi dipakai.
export const schedules = sqliteTable('schedules', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  subjectId: integer('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['regular', 'temporary_move', 'one_off'] }).notNull().default('regular'),
  parentScheduleId: integer('parent_schedule_id').references((): AnySQLiteColumn => schedules.id, { onDelete: 'set null' }),
  status: text('status', { enum: ['active', 'skipped', 'ended'] }).notNull().default('active'),
  skippedUntil: text('skipped_until'), // ISO timestamp
  isOnline: integer('is_online', { mode: 'boolean' }).notNull().default(false),
  building: text('building'),
  floor: text('floor'),
  room: text('room'),
  day: text('day').notNull(),
  timeStart: text('time_start').notNull(),
  timeEnd: text('time_end').notNull(),
  endDate: text('end_date'), // ISO timestamp for auto-expiry (temporary_move & one_off)
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`),
  periodId: integer('period_id').references(() => subjectPeriods.id, { onDelete: 'cascade' }),
  validFrom: text('valid_from'), // YYYY-MM-DD, diisi setelah pindah permanen
  validUntil: text('valid_until') // YYYY-MM-DD
})

// Perubahan untuk satu pertemuan: dipindah, ditiadakan, atau kuliah tambahan
export const scheduleChanges = sqliteTable('schedule_changes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  subjectId: integer('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  scheduleId: integer('schedule_id').references(() => schedules.id, { onDelete: 'cascade' }), // kosong untuk kuliah tambahan
  kind: text('kind', { enum: ['moved', 'cancelled', 'extra'] }).notNull(),
  originalDate: text('original_date'), // YYYY-MM-DD, kosong untuk kuliah tambahan
  newDate: text('new_date'), // YYYY-MM-DD, kosong bila ditiadakan
  timeStart: text('time_start'),
  timeEnd: text('time_end'),
  isOnline: integer('is_online', { mode: 'boolean' }).notNull().default(false),
  building: text('building'),
  floor: text('floor'),
  room: text('room'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
}, table => [
  uniqueIndex('schedule_changes_unique_idx').on(table.scheduleId, table.originalDate)
])

export const eventPresets = sqliteTable('event_presets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  color: text('color').notNull(),
  icon: text('icon').notNull(),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
})

export const events = sqliteTable('events', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  subjectId: integer('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  scheduleId: integer('schedule_id').references(() => schedules.id, { onDelete: 'set null' }), // peninggalan model lama
  kind: text('kind', { enum: ['task', 'event', 'info'] }).notNull().default('info'),
  authorId: integer('author_id').references(() => users.id, { onDelete: 'set null' }),
  presetId: integer('preset_id').references(() => eventPresets.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description'), // TipTap JSON or HTML string
  type: text('type'), // e.g. "Tugas", "Informasi", "Ujian"
  color: text('color'), // e.g. "#3b82f6"
  icon: text('icon'), // e.g. "i-lucide-info"
  endDate: text('end_date'), // ISO timestamp: batas waktu tugas, atau kapan info berhenti tampil
  eventDate: text('event_date'), // YYYY-MM-DD, hanya untuk event
  timeStart: text('time_start'),
  timeEnd: text('time_end'),
  place: text('place'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
})

export const holidays = sqliteTable('holidays', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  date: text('date').notNull(), // YYYY-MM-DD
  name: text('name').notNull(),
  type: text('type', { enum: ['holiday', 'leave'] }).notNull().default('holiday'),
  source: text('source'), // kosong bila ditambahkan atau diubah pengurus
  authorId: integer('author_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`)
}, table => [
  uniqueIndex('holidays_date_idx').on(table.date)
])

export const holidaySyncs = sqliteTable('holiday_syncs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  year: integer('year').notNull(),
  source: text('source').notNull(),
  changes: integer('changes').notNull().default(0),
  authorId: integer('author_id').references(() => users.id, { onDelete: 'set null' }),
  syncedAt: text('synced_at').notNull() // ISO timestamp
})

// Perangkat yang menerima notifikasi push. Tidak terkait akun, karena mahasiswa tidak punya akun.
export const pushDevices = sqliteTable('push_devices', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  fid: text('fid').notNull().unique(), // Firebase Installation ID
  topics: text('topics', { mode: 'json' }).$type<PushTopic[]>().notNull(),
  createdAt: integer('created_at').notNull(), // epoch ms
  updatedAt: integer('updated_at').notNull() // epoch ms
})

export const pushMessages = sqliteTable('push_messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  topic: text('topic').$type<PushTopic>().notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  url: text('url').notNull(),
  dedupeKey: text('dedupe_key').notNull().unique(), // mencegah pesan yang sama terkirim dua kali
  expiresAt: integer('expires_at').notNull(), // epoch ms
  createdAt: integer('created_at').notNull() // epoch ms
})

// Antrean: satu baris per pesan per perangkat, dihapus setelah terkirim
export const pushDeliveries = sqliteTable('push_deliveries', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  messageId: integer('message_id').notNull().references(() => pushMessages.id, { onDelete: 'cascade' }),
  deviceId: integer('device_id').notNull().references(() => pushDevices.id, { onDelete: 'cascade' }),
  attempts: integer('attempts').notNull().default(0),
  nextAttemptAt: integer('next_attempt_at').notNull() // epoch ms
}, table => [
  uniqueIndex('push_deliveries_unique_idx').on(table.messageId, table.deviceId),
  index('push_deliveries_device_idx').on(table.deviceId),
  index('push_deliveries_next_idx').on(table.nextAttemptAt)
])

// Database Inferred Types
export type UserSelect = typeof users.$inferSelect
export type UserInsert = typeof users.$inferInsert

export type AcademicYearInsert = typeof academicYears.$inferInsert

export type LecturerInsert = typeof lecturers.$inferInsert

export type SubjectInsert = typeof subjects.$inferInsert
export type SubjectLecturerSelect = typeof subjectLecturers.$inferSelect

export type ScheduleInsert = typeof schedules.$inferInsert

export type BlockInsert = typeof blocks.$inferInsert

export type SubjectPeriodInsert = typeof subjectPeriods.$inferInsert

export type ScheduleChangeInsert = typeof scheduleChanges.$inferInsert

export type EventPresetInsert = typeof eventPresets.$inferInsert

export type EventInsert = typeof events.$inferInsert

export type HolidayInsert = typeof holidays.$inferInsert

export type HolidaySyncInsert = typeof holidaySyncs.$inferInsert

export type PushMessageInsert = typeof pushMessages.$inferInsert

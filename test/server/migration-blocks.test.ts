import { describe, it, expect, beforeAll } from 'vitest'
import { createMemoryClient, migrate } from '../helpers/database'

describe('migration 0006_add_blocks', () => {
  const client = createMemoryClient()
  const rows = async (sql: string) => (await client.execute(sql)).rows.map(r => ({ ...r }))

  beforeAll(async () => {
    await migrate(client, 0, 5)
    await client.executeMultiple(`
      INSERT INTO academic_years (id, year_start, year_end, semester, is_current_active_year) VALUES (1, 2026, 2027, 'ganjil', 1);
      INSERT INTO subjects (id, academic_year_id, name) VALUES (1, 1, 'Basis Data'), (2, 1, 'Statistika'), (3, 1, 'Selesai'), (4, 1, 'Jumat');
      INSERT INTO schedules (id, subject_id, type, parent_schedule_id, status, skipped_until, day, time_start, time_end, end_date, created_at) VALUES
        (1, 1, 'regular', NULL, 'active', NULL, 'Selasa', '08:00', '10:30', NULL, '2026-11-01 00:00:00'),
        (2, 1, 'temporary_move', 1, 'active', NULL, 'Kamis', '13:00', '15:30', '2026-11-19T08:30:00.000Z', '2026-11-16 02:00:00'),
        (3, 2, 'regular', NULL, 'skipped', '2026-11-23T08:30:00.000Z', 'Senin', '13:00', '15:30', NULL, '2026-11-01 00:00:00'),
        (4, 3, 'regular', NULL, 'ended', NULL, 'Rabu', '08:00', '10:00', NULL, '2026-11-01 00:00:00'),
        (5, 4, 'regular', NULL, 'active', NULL, 'Jumat', '08:00', '10:00', NULL, '2026-11-01 00:00:00'),
        (6, 4, 'temporary_move', 5, 'active', NULL, 'Senin', '08:00', '10:00', '2026-11-23T03:00:00.000Z', '2026-11-16 02:00:00'),
        (7, 2, 'one_off', NULL, 'active', NULL, 'Sabtu', '07:00', '08:00', '2026-11-20T18:00:00.000Z', '2026-11-16 02:00:00'),
        (8, 1, 'regular', NULL, 'active', NULL, 'Kamis', '08:00', '10:30', NULL, '2026-11-01 00:00:00');
      INSERT INTO events (id, schedule_id, title, type, end_date) VALUES
        (1, 1, 'Latihan', 'Tugas', '2026-11-23T01:00:00.000Z'),
        (2, 8, 'UTS', 'Ujian', '2026-11-25T18:00:00.000Z'),
        (3, 3, 'Bawa laptop', 'Informasi', NULL),
        (4, 2, 'Tanpa jenis', NULL, NULL);
    `)
    await migrate(client, 6, 6)
  })

  it('creates two undated blocks for every semester', async () => {
    expect(await rows('SELECT name, start_date FROM blocks ORDER BY id')).toEqual([
      { name: 'Blok 1', start_date: null },
      { name: 'Blok 2', start_date: null }
    ])
  })

  it('keeps every weekly class, in one period per subject', async () => {
    const list = await rows(`SELECT s.id, sp.block_id, s.valid_until IS NOT NULL AS ended, sp.end_date IS NOT NULL AS period_ended
      FROM schedules s INNER JOIN subject_periods sp ON sp.id = s.period_id AND sp.subject_id = s.subject_id ORDER BY s.id`)
    expect(list).toEqual([
      { id: 1, block_id: null, ended: 0, period_ended: 0 },
      { id: 3, block_id: null, ended: 0, period_ended: 0 },
      { id: 4, block_id: null, ended: 1, period_ended: 1 },
      { id: 5, block_id: null, ended: 0, period_ended: 0 },
      { id: 8, block_id: null, ended: 0, period_ended: 0 }
    ])
    expect(await rows('SELECT COUNT(*) AS n FROM subject_periods')).toEqual([{ n: 4 }])
  })

  it('turns moves, skips and one-off classes into changes', async () => {
    expect(await rows('SELECT schedule_id, kind, original_date, new_date, time_start FROM schedule_changes ORDER BY id')).toEqual([
      { schedule_id: 1, kind: 'moved', original_date: '2026-11-17', new_date: '2026-11-19', time_start: '13:00' },
      // Dibuat saat Jumat 20 Nov masih menunggu, jadi Jumat 27 Nov tidak boleh dikosongkan
      { schedule_id: null, kind: 'extra', original_date: null, new_date: '2026-11-23', time_start: '08:00' },
      { schedule_id: null, kind: 'extra', original_date: null, new_date: '2026-11-21', time_start: '07:00' },
      { schedule_id: 3, kind: 'cancelled', original_date: '2026-11-23', new_date: null, time_start: null }
    ])
  })

  it('attaches tasks, events and info to the subject', async () => {
    expect(await rows('SELECT id, subject_id, kind, event_date FROM events ORDER BY id')).toEqual([
      { id: 1, subject_id: 1, kind: 'task', event_date: null },
      { id: 2, subject_id: 1, kind: 'event', event_date: '2026-11-26' },
      { id: 3, subject_id: 2, kind: 'info', event_date: null },
      { id: 4, subject_id: 1, kind: 'info', event_date: null }
    ])
  })
})

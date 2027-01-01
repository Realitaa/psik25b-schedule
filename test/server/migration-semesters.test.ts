import { describe, it, expect } from 'vitest'
import { createClient } from '@libsql/client'
import { migrate } from '../helpers/database'

describe('migration 0002_semesters', () => {
  it('numbers old academic years in order and keeps their blocks and subjects', async () => {
    const client = createClient({ url: ':memory:' })
    await client.execute('PRAGMA foreign_keys = ON')
    await migrate(client, 0, 1)
    await client.executeMultiple(`
      INSERT INTO academic_years (id, year_start, year_end, semester, is_current_active_year) VALUES
        (5, 2026, 2027, 'genap', 1),
        (9, 2026, 2027, 'ganjil', 0),
        (2, 2025, 2026, 'genap', 0);
      INSERT INTO subjects (id, academic_year_id, name) VALUES (1, 5, 'Basis Data'), (2, 9, 'Algoritma');
      INSERT INTO blocks (id, academic_year_id, name) VALUES (1, 5, 'Blok 1');
    `)

    await migrate(client, 2, 2)

    const rows = async (sql: string) => (await client.execute(sql)).rows.map(row => Object.values(row))
    expect(await rows('SELECT id, number, is_active FROM semesters ORDER BY number')).toEqual([[2, 1, 0], [9, 2, 0], [5, 3, 1]])
    expect(await rows('SELECT id, semester_id FROM subjects ORDER BY id')).toEqual([[1, 5], [2, 9]])
    expect(await rows('SELECT id, semester_id FROM blocks')).toEqual([[1, 5]])
    expect(await rows('PRAGMA foreign_key_check')).toEqual([])
  })
})

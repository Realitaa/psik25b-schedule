import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Handler-nya memakai fungsi global Nitro, jadi yang diperiksa adalah penjaganya
describe('AI settings endpoints', () => {
  const folder = 'server/api/ai/settings'
  it.each(readdirSync(folder))('%s checks for a superadmin first', (file) => {
    const handler = readFileSync(`${folder}/${file}`, 'utf8').split('defineApiHandler(async (event) => {')[1]!
    expect(handler.trim().startsWith('await requireSuperadmin(event)')).toBe(true)
  })
})

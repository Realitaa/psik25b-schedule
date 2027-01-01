import { describe, it, expect } from 'vitest'
import { webUrlSchema } from '../../server/utils/schemas'

describe('webUrlSchema', () => {
  it('accepts http and https links and trims them', () => {
    expect(webUrlSchema.parse(' https://simpeg.kampus.ac.id/pegawai?id=1 ')).toBe('https://simpeg.kampus.ac.id/pegawai?id=1')
    expect(webUrlSchema.safeParse('http://simpeg.kampus.ac.id').success).toBe(true)
  })

  it.each(['javascript:alert(1)', 'data:text/html,x', 'simpeg.kampus.ac.id', ''])('rejects %j', (url) => {
    expect(webUrlSchema.safeParse(url).success).toBe(false)
  })
})

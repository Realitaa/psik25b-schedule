import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fetchHolidays } from '../../server/services/holiday.service'

const primary = {
  success: true,
  data: [
    { date: '2027-03-08', day: 'Senin', name: 'Hari Suci Nyepi', type: 'holiday' },
    { date: '2027-03-09', day: 'Selasa', name: 'Hari Raya Idul Fitri', type: 'leave' }
  ]
}
const fallback = [{ date: '2027-03-08', localName: 'Hari Raya Nyepi', name: 'Day of Silence' }]

describe('fetchHolidays', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('$fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('returns holidays and names collective leave', async () => {
    fetchMock.mockResolvedValueOnce(primary)
    expect(await fetchHolidays(2027)).toEqual([
      { date: '2027-03-08', description: 'Hari Suci Nyepi' },
      { date: '2027-03-09', description: 'Cuti bersama Hari Raya Idul Fitri' }
    ])
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it.each([
    ['is down', () => Promise.reject(new Error('503'))],
    ['has no data for the year', () => Promise.resolve({ success: true, data: [] })],
    ['changes its format', () => Promise.resolve({ holidays: [] })]
  ])('uses the fallback when the main source %s', async (_, respond) => {
    fetchMock.mockImplementationOnce(respond).mockResolvedValueOnce(fallback)
    expect(await fetchHolidays(2027)).toEqual([{ date: '2027-03-08', description: 'Hari Raya Nyepi' }])
  })

  it('throws when both sources fail, so an empty list is never cached', async () => {
    fetchMock.mockRejectedValue(new Error('offline'))
    await expect(fetchHolidays(2027)).rejects.toThrow('offline')
  })
})

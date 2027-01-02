import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mediaService } from '../../server/services/media.service'
import { pushService } from '../../server/services/push.service'
import { loginLimiter } from '../../server/utils/login-limiter'

describe('push:tick', () => {
  beforeEach(() => {
    vi.stubGlobal('defineTask', (task: object) => task)
    vi.useFakeTimers()
    for (const method of ['queueReminders', 'deliver', 'cleanUp'] as const) vi.spyOn(pushService, method).mockResolvedValue(undefined as never)
    vi.spyOn(loginLimiter, 'cleanUp').mockResolvedValue()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('sends notifications every minute, and cleans up images once a day', async () => {
    const cleanUp = vi.spyOn(mediaService, 'cleanUp').mockResolvedValue(0)
    const { default: task } = await import('../../server/tasks/push/tick')
    const start = Date.parse('2027-01-02T00:00:00Z')
    for (let minute = 0; minute < 24 * 60; minute++) {
      vi.setSystemTime(start + minute * 60_000)
      await task.run({} as never)
    }
    expect(pushService.deliver).toHaveBeenCalledTimes(1440)
    expect(cleanUp.mock.calls).toEqual([[new Date('2027-01-03T03:01:00+07:00')]])
  })
})

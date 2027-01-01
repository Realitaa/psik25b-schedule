import type { EventSelect, PermanentMoveDTO, SavePushDeviceDTO, ScheduleChangeSelect } from '#shared/types'
import { semesterRepository, type SemesterRepository } from '../repositories/semester.repository'
import { eventRepository, type EventRepository } from '../repositories/event.repository'
import { holidayRepository, type HolidayRepository } from '../repositories/holiday.repository'
import { pushRepository, type PushRepository } from '../repositories/push.repository'
import { subjectRepository, type SubjectRepository } from '../repositories/subject.repository'
import { timetableRepository, type TimetableRepository } from '../repositories/timetable.repository'
import { createFcmSender, isFcmConfigured, type PushResult } from '../utils/fcm'
import {
  buildChangeMessage,
  buildClassReminders,
  buildDeadlineReminders,
  buildEventMessage,
  buildPermanentMoveMessage,
  buildUndoMessage,
  getChangeKey,
  type PushMessage
} from './push-messages'
import { timetableService, type TimetableService } from './timetable.service'

// Workers paket gratis: 50 permintaan keluar per pemanggilan, satu dipakai untuk token
const BATCH_SIZE = 40
// Workers hanya membuka 6 koneksi sekaligus
const CONCURRENCY = 6
const LEASE_MS = 2 * 60 * 1000
const MAX_ATTEMPTS = 5
const KEEP_MESSAGES_MS = 90 * 24 * 60 * 60 * 1000
const MAX_TITLE = 120
const MAX_BODY = 300

const shorten = (text: string, max: number) => text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text

export class PushService {
  constructor(
    private readonly repo: PushRepository = pushRepository,
    private readonly timetable: TimetableService = timetableService,
    private readonly timetableRepo: TimetableRepository = timetableRepository,
    private readonly subjectRepo: SubjectRepository = subjectRepository,
    private readonly eventRepo: EventRepository = eventRepository,
    private readonly holidayRepo: HolidayRepository = holidayRepository,
    private readonly semesterRepo: SemesterRepository = semesterRepository
  ) {}

  async saveDevice(dto: SavePushDeviceDTO): Promise<void> {
    await this.repo.saveDevice({ ...dto, topics: [...new Set(dto.topics)] }, Date.now())
  }

  async deleteDevice(fid: string): Promise<void> {
    await this.repo.deleteDevice(fid)
  }

  async announceChange(change: ScheduleChangeSelect, now = new Date()): Promise<void> {
    if (!isFcmConfigured()) return
    const { name, origin } = await this.getChangeContext(change)
    await this.announce(buildChangeMessage(change, name, origin, now), now)
  }

  /** Dipanggil sebelum perubahan dihapus. null bila perubahannya dulu tidak diberitahukan. */
  async prepareUndo(changeId: number, now = new Date()): Promise<PushMessage | null> {
    if (!isFcmConfigured() || !await this.repo.hasMessage(getChangeKey(changeId))) return null
    const change = await this.timetableRepo.findChangeById(changeId)
    if (!change) return null
    const { name, origin } = await this.getChangeContext(change)
    return buildUndoMessage(change, name, origin, now)
  }

  async announcePermanentMove(classTimeId: number, dto: PermanentMoveDTO, now = new Date()): Promise<void> {
    if (!isFcmConfigured()) return
    const classTime = await this.timetableRepo.findClassTimeById(classTimeId)
    const subject = classTime && await this.subjectRepo.findById(classTime.subjectId)
    if (subject) await this.announce(buildPermanentMoveMessage(classTimeId, subject.name, dto, now), now)
  }

  async announceEvent(event: EventSelect, action: 'created' | 'updated', now = new Date()): Promise<void> {
    if (isFcmConfigured()) await this.announce(buildEventMessage(event, action, now), now)
  }

  async announce(message: PushMessage | null, now = new Date()): Promise<void> {
    if (!message) return
    await this.queue(message, now)
    await this.deliver(now)
  }

  async queueReminders(now = new Date()): Promise<void> {
    if (!isFcmConfigured()) return
    const semester = await this.semesterRepo.findActive()
    if (!semester) return
    const [timetable, events, holidays] = await Promise.all([
      this.timetable.getTimetable(semester.id),
      this.eventRepo.findAll(semester.id),
      this.holidayRepo.findPublic()
    ])
    const reminders = [...buildClassReminders(timetable, holidays, now), ...buildDeadlineReminders(events, now)]
    const known = await this.repo.findKnownKeys(reminders.map(reminder => reminder.dedupeKey))
    for (const reminder of reminders) {
      if (!known.has(reminder.dedupeKey)) await this.queue(reminder, now)
    }
  }

  /** Mengirim satu putaran antrean. Sisanya dikirim putaran berikutnya lewat cron. */
  async deliver(now = new Date()): Promise<void> {
    if (!isFcmConfigured()) return
    const deliveries = await this.repo.claim(now.getTime(), now.getTime() + LEASE_MS, BATCH_SIZE)
    if (deliveries.length === 0) return

    const results = new Map<number, PushResult>()
    try {
      const sender = await createFcmSender()
      const waiting = [...deliveries]
      await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
        for (let next = waiting.shift(); next; next = waiting.shift()) {
          const ttl = Math.max(1, Math.floor((next.expiresAt - now.getTime()) / 1000))
          results.set(next.id, await sender.send(next.fid, next.payload, ttl))
        }
      }))
    } catch (err) {
      // Tanpa token tidak ada yang terkirim, jadi semuanya dicoba lagi nanti
      console.error('[Push] Token FCM tidak bisa diambil', err)
    }

    const withResult = (...wanted: PushResult[]) => deliveries.filter(d => wanted.includes(results.get(d.id) ?? 'retry'))
    const retries = withResult('retry')
    await this.repo.finish([
      ...withResult('sent', 'rejected'),
      ...retries.filter(d => d.attempts >= MAX_ATTEMPTS)
    ].map(d => d.id))
    await this.repo.retryLater(retries.filter(d => d.attempts < MAX_ATTEMPTS).map(d => d.id), now.getTime())
    await this.repo.deleteDevices([...new Set(withResult('gone').map(d => d.deviceId))])
  }

  async cleanUp(now = new Date()): Promise<void> {
    await this.repo.cleanUp(now.getTime(), now.getTime() - KEEP_MESSAGES_MS)
  }

  private async queue(message: PushMessage, now: Date): Promise<void> {
    await this.repo.queue({
      ...message,
      title: shorten(message.title, MAX_TITLE),
      body: shorten(message.body, MAX_BODY),
      createdAt: now.getTime()
    })
  }

  private async getChangeContext(change: ScheduleChangeSelect) {
    const [subject, origin] = await Promise.all([
      this.subjectRepo.findById(change.subjectId),
      change.scheduleId ? this.timetableRepo.findClassTimeById(change.scheduleId) : undefined
    ])
    return { name: subject?.name || 'Mata kuliah', origin }
  }
}

export const pushService = new PushService()

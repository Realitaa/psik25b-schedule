import { z } from 'zod'
import type { AiSuggestions } from '#shared/types'
import { isEventPast } from '#shared/utils/event'
import { subjectRepository, type SubjectRepository } from '../repositories/subject.repository'
import { completeChat } from '../utils/chat-completion'
import { AppException, NotFoundException, ValidationException } from '../utils/exceptions'
import { dateSchema, timeSchema } from '../utils/schemas'
import { buildSuggestionMessages, MAX_SUGGESTIONS } from './ai-prompt'
import { aiSettingsService, type AiSettingsService } from './ai-settings.service'
import { eventService, type EventService } from './event.service'
import { timetableService, type TimetableService } from './timetable.service'

// Isian yang keliru dikosongkan, supaya satu kesalahan kecil tidak membuang semua saran
const textSchema = z.string().trim().catch('')
const suggestionSchema = z.object({
  kind: z.enum(['task', 'event', 'info']),
  title: z.string().trim().min(1),
  description: textSchema,
  reason: textSchema,
  quote: textSchema,
  date: dateSchema.nullable().catch(null),
  timeStart: timeSchema.nullable().catch(null),
  timeEnd: timeSchema.nullable().catch(null),
  place: z.string().trim().min(1).nullable().catch(null)
})
const answerSchema = z.object({ summary: textSchema, items: z.array(z.unknown()) })

/** Model bisa menambahkan pagar kode atau kalimat pembuka di sekitar JSON-nya */
function readJson(answer: string): unknown {
  const text = answer.replace(/<think>[\s\S]*?<\/think>/g, '')
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    return null
  }
}

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function parseSuggestions(answer: string, transcript: string): AiSuggestions {
  const parsed = answerSchema.safeParse(readJson(answer))
  if (!parsed.success) throw new AppException('Jawaban AI tidak bisa dibaca. Coba lagi, atau ganti modelnya.', 502)

  const source = normalize(transcript)
  const items = parsed.data.items.flatMap((item) => {
    const { success, data } = suggestionSchema.safeParse(item)
    if (!success) return []
    const quote = normalize(data.quote)
    return [{ ...data, isQuoteFound: quote !== '' && source.includes(quote) }]
  })
  return { summary: parsed.data.summary, items: items.slice(0, MAX_SUGGESTIONS) }
}

export class AiService {
  constructor(
    private readonly settings: AiSettingsService = aiSettingsService,
    private readonly subjectRepo: SubjectRepository = subjectRepository,
    private readonly timetables: TimetableService = timetableService,
    private readonly events: EventService = eventService
  ) {}

  async suggestEvents(subjectId: number, transcript: string, now = new Date()): Promise<AiSuggestions> {
    const config = await this.settings.getConfig()
    if (!config) throw new ValidationException('Layanan AI belum disetel. Minta superadmin mengisinya di Setelan AI.')
    const subject = await this.subjectRepo.findById(subjectId)
    if (!subject?.semesterId) throw new NotFoundException('Mata kuliah tidak ditemukan')

    const [timetable, events] = await Promise.all([
      this.timetables.getTimetable(subject.semesterId),
      this.events.getEvents(subject.semesterId)
    ])
    const messages = buildSuggestionMessages({
      subject,
      timetable,
      events: events.filter(e => e.subjectId === subjectId && !isEventPast(e, now)),
      transcript,
      now
    })
    return parseSuggestions(await completeChat(config, messages, { json: true }), transcript)
  }
}

export const aiService = new AiService()

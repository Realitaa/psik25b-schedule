import type { EventPresetSelect } from './event-preset'

export interface EventAuthor {
  id: number
  username: string
  name: string | null
}

/** task: tugas dengan batas waktu, event: ujian, presentasi, dan sejenisnya, info: pengumuman */
export type EventKind = 'task' | 'event' | 'info'

export interface EventSelect {
  id: number
  subjectId: number
  scheduleId: number | null
  kind: EventKind
  authorId: number | null
  presetId: number | null
  title: string
  description: string | null
  type: string | null
  color: string | null
  icon: string | null
  endDate: string | null
  eventDate: string | null
  timeStart: string | null
  timeEnd: string | null
  place: string | null
  createdAt: string | null
  author?: EventAuthor | null
  preset?: EventPresetSelect | null
  subject?: { id: number, name: string } | null
}

export interface CreateEventDTO {
  subjectId: number
  kind: EventKind
  presetId?: number | null
  title: string
  description?: string | null
  type?: string | null
  color?: string | null
  icon?: string | null
  endDate?: string | null
  eventDate?: string | null
  timeStart?: string | null
  timeEnd?: string | null
  place?: string | null
  authorId?: number | null
}

export type UpdateEventDTO = Partial<Omit<CreateEventDTO, 'authorId'>>

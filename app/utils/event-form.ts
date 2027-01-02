import type { CreateEventDTO, EventKind, EventSelect } from '#shared/types'
import { EVENT_KINDS, MAX_DESCRIPTION_LENGTH } from '#shared/utils/event'
import { withoutEmbeddedImages } from './image-upload'

/** Isian formulir tugas, event, dan info. Tanggal dan jam dalam WIB, kosong berarti tidak diisi. */
export interface EventForm {
  subjectId: number | undefined
  kind: EventKind
  color: string
  icon: string
  title: string
  description: string
  deadlineDate: string
  deadlineTime: string
  eventDate: string
  timeStart: string
  timeEnd: string
  place: string
}

export function createEventForm(kind: EventKind, values: Partial<EventForm> = {}): EventForm {
  return {
    subjectId: undefined,
    kind,
    color: EVENT_KINDS[kind].color,
    icon: EVENT_KINDS[kind].icon,
    title: '',
    description: '',
    deadlineDate: '',
    deadlineTime: '23:59',
    eventDate: '',
    timeStart: '',
    timeEnd: '',
    place: '',
    ...values
  }
}

/** "2026-11-23T01:00:00.000Z" menjadi "2026-11-23T08:00" (WIB) */
function toWibInput(iso?: string | null): string {
  if (!iso) return ''
  const date = new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 16)
}

/** Rinciannya tidak ikut, karena harus diambil terpisah */
export function editEventForm(event: EventSelect): EventForm {
  return createEventForm(event.kind, {
    subjectId: event.subjectId,
    color: event.color || EVENT_KINDS[event.kind].color,
    icon: event.icon || EVENT_KINDS[event.kind].icon,
    title: event.title,
    deadlineDate: toWibInput(event.endDate).slice(0, 10),
    deadlineTime: toWibInput(event.endDate).slice(11) || '23:59',
    eventDate: event.eventDate || '',
    timeStart: event.timeStart || '',
    timeEnd: event.timeEnd || '',
    place: event.place || ''
  })
}

/** Warna dan ikon ikut berganti, kecuali yang sudah dipilih sendiri */
export function setEventFormKind(form: EventForm, kind: EventKind) {
  const before = EVENT_KINDS[form.kind]
  if (form.color === before.color) form.color = EVENT_KINDS[kind].color
  if (form.icon === before.icon) form.icon = EVENT_KINDS[kind].icon
  form.kind = kind
}

export function toEventBody(form: EventForm): Omit<CreateEventDTO, 'subjectId'> {
  const isEvent = form.kind === 'event'
  return {
    kind: form.kind,
    color: form.color,
    icon: form.icon,
    title: form.title,
    description: form.description || null,
    endDate: !isEvent && form.deadlineDate ? new Date(`${form.deadlineDate}T${form.deadlineTime || '23:59'}:00+07:00`).toISOString() : null,
    eventDate: isEvent ? form.eventDate || null : null,
    timeStart: isEvent ? form.timeStart || null : null,
    timeEnd: isEvent ? form.timeEnd || null : null,
    place: isEvent ? form.place || null : null
  }
}

/** Kenapa rinciannya belum bisa disimpan. Kosong bila tidak ada masalah. */
export function getDescriptionProblem(form: EventForm): string {
  // Kotak sementara dari components/event/image-upload.ts
  if (form.description.includes('data-type="image-upload"')) return 'Ada gambar yang belum selesai diunggah.'
  if (withoutEmbeddedImages(form.description).length > MAX_DESCRIPTION_LENGTH) return 'Rinciannya terlalu panjang. Kurangi teksnya.'
  return ''
}

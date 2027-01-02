import type { EventKind } from './event'

/** Kunci API tidak pernah dikirim ke browser */
export interface AiSettingsSelect {
  baseUrl: string
  model: string
  /** false bila kunci lama tidak bisa dibuka lagi, misalnya setelah NUXT_APP_SECRET diganti */
  hasKey: boolean
}

export interface AiSettingsDTO {
  baseUrl: string
  model: string
  /** Kosong: memakai kunci yang tersimpan */
  apiKey?: string
}

export interface AiSuggestion {
  kind: EventKind
  title: string
  /** Teks biasa, bukan HTML */
  description: string
  /** Kenapa AI menyarankannya */
  reason: string
  /** Bagian transkrip yang menjadi sumbernya */
  quote: string
  /** false bila kutipannya tidak ada di transkrip */
  isQuoteFound: boolean
  date: string | null
  timeStart: string | null
  timeEnd: string | null
  place: string | null
}

export interface AiSuggestions {
  summary: string
  items: AiSuggestion[]
}

import { AppException } from './exceptions'

export interface AiConfig {
  baseUrl: string
  model: string
  apiKey: string
}

export interface ChatMessage {
  role: 'system' | 'user'
  content: string
}

interface Completion {
  choices?: Array<{ message?: { content?: string | null }, finish_reason?: string }>
}

/** 502, supaya tidak tertukar dengan 401 dan 429 milik situs ini sendiri */
const fail = (message: string) => new AppException(message, 502)

async function request(config: AiConfig, body: object, timeoutMs: number): Promise<Response> {
  try {
    return await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: config.model, stream: false, ...body }),
      signal: AbortSignal.timeout(timeoutMs)
    })
  } catch (err) {
    throw describeFailure(err)
  }
}

function describeFailure(err: unknown): AppException {
  if (err instanceof Error && err.name === 'TimeoutError') return fail('Layanan AI terlalu lama menjawab. Coba lagi, atau pendekkan transkripnya.')
  return fail('Layanan AI tidak bisa dihubungi. Periksa alamat API di Setelan AI.')
}

function describeStatus(status: number): string {
  if (status === 401 || status === 403) return 'Kunci API ditolak layanan AI. Periksa Setelan AI.'
  if (status === 402) return 'Saldo layanan AI habis.'
  if (status === 404) return 'Alamat API atau nama model tidak ditemukan. Periksa Setelan AI.'
  if (status === 413) return 'Transkrip terlalu panjang untuk model AI ini.'
  if (status === 429) return 'Batas pemakaian layanan AI tercapai. Coba lagi nanti.'
  return `Layanan AI sedang bermasalah (${status}). Coba lagi nanti.`
}

/** Memanggil layanan yang mengikuti API Chat Completions milik OpenAI. Isi pesan dan kunci tidak pernah dicatat. */
export async function completeChat(config: AiConfig, messages: ChatMessage[], { json = false, timeoutMs = 120_000 } = {}): Promise<string> {
  let response = await request(config, { messages, ...(json && { response_format: { type: 'json_object' } }) }, timeoutMs)
  // Sebagian layanan menolak response_format. Perintah di prompt sudah meminta JSON.
  if (json && (response.status === 400 || response.status === 422)) {
    await response.body?.cancel()
    response = await request(config, { messages }, timeoutMs)
  }
  if (!response.ok) {
    await response.body?.cancel()
    console.error(`[AI] Permintaan ditolak dengan status ${response.status}`)
    throw fail(describeStatus(response.status))
  }

  let completion: Completion | null
  try {
    completion = await response.json() as Completion
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') throw describeFailure(err)
    completion = null
  }
  const choice = completion?.choices?.[0]
  if (!choice) throw fail('Jawaban dari alamat API ini tidak sesuai format OpenAI. Periksa Setelan AI.')
  if (choice.finish_reason === 'length') throw fail('Jawaban AI terpotong karena terlalu panjang. Coba bagi transkripnya.')
  return choice.message?.content || ''
}

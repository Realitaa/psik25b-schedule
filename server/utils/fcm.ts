import type { PushPayload } from '#shared/types'

interface ServiceAccount {
  project_id: string
  client_email: string
  private_key: string
}

/**
 * - sent: diterima FCM
 * - gone: perangkat sudah tidak terdaftar
 * - retry: gangguan sementara
 * - rejected: ditolak, dan mengulang tidak akan membantu
 */
export type PushResult = 'sent' | 'gone' | 'retry' | 'rejected'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
const TIMEOUT_MS = 10_000

let cachedToken: { value: string, email: string, expiresAt: number } | null = null

function getServiceAccount(): ServiceAccount | null {
  const workerEnv = (globalThis as { __env__?: Record<string, unknown> }).__env__
  const raw = workerEnv?.NUXT_FCM_SERVICE_ACCOUNT || process.env.NUXT_FCM_SERVICE_ACCOUNT
  if (!raw || typeof raw !== 'string') return null
  try {
    const account = JSON.parse(raw) as Partial<ServiceAccount>
    if (account.project_id && account.client_email && account.private_key) return account as ServiceAccount
  } catch {
    // Isi rahasianya tidak ikut dicatat
  }
  console.error('[Push] NUXT_FCM_SERVICE_ACCOUNT bukan JSON service account yang lengkap')
  return null
}

export function isFcmConfigured(): boolean {
  return getServiceAccount() !== null
}

const toBase64Url = (data: string | ArrayBuffer) => Buffer.from(data as string).toString('base64url')

async function signJwt(account: ServiceAccount, now: number): Promise<string> {
  const der = Buffer.from(account.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, ''), 'base64')
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const issuedAt = Math.floor(now / 1000)
  const claims = { iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat: issuedAt, exp: issuedAt + 3600 }
  const unsigned = `${toBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${toBase64Url(JSON.stringify(claims))}`
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))
  return `${unsigned}.${toBase64Url(signature)}`
}

async function getAccessToken(account: ServiceAccount): Promise<string> {
  const now = Date.now()
  if (cachedToken && cachedToken.email === account.client_email && cachedToken.expiresAt > now) return cachedToken.value

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: await signJwt(account, now)
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  if (!response.ok) throw new Error(`Token FCM ditolak dengan status ${response.status}`)
  const { access_token, expires_in } = await response.json() as { access_token: string, expires_in: number }
  cachedToken = { value: access_token, email: account.client_email, expiresAt: now + (expires_in - 300) * 1000 }
  return access_token
}

export interface FcmSender {
  send: (fid: string, payload: PushPayload, ttlSeconds: number) => Promise<PushResult>
}

/** Token diambil sekali di awal, lalu dipakai untuk semua perangkat dalam satu putaran */
export async function createFcmSender(): Promise<FcmSender> {
  const account = getServiceAccount()
  if (!account) throw new Error('FCM belum dikonfigurasi')
  const token = await getAccessToken(account)
  const url = `https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`

  return {
    async send(fid, payload, ttlSeconds) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: { fid, data: payload, webpush: { headers: { TTL: String(ttlSeconds), Urgency: 'high' } } }
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS)
        })
        if (response.ok) {
          await response.body?.cancel()
          return 'sent'
        }
        return await readFailure(response)
      } catch (err) {
        console.error('[Push] FCM tidak bisa dihubungi', err)
        return 'retry'
      }
    }
  }
}

async function readFailure(response: Response): Promise<PushResult> {
  const body = await response.json().catch(() => null) as { error?: { details?: Array<{ errorCode?: string }> } } | null
  const code = body?.error?.details?.find(detail => detail.errorCode)?.errorCode
  if (code === 'UNREGISTERED') return 'gone'

  console.error(`[Push] FCM menolak pesan: ${response.status} ${code || ''}`)
  if (response.status === 401) cachedToken = null
  return response.status === 401 || response.status === 429 || response.status >= 500 ? 'retry' : 'rejected'
}

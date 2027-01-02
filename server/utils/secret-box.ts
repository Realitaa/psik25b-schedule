import { readEnv } from './env'

const IV_LENGTH = 12

/** Kunci khusus untuk database, diturunkan dari NUXT_APP_SECRET supaya tidak perlu rahasia tambahan */
async function getKey(): Promise<CryptoKey> {
  const secret = readEnv('NUXT_APP_SECRET')
  if (!secret) throw new Error('NUXT_APP_SECRET belum diisi')
  const encoder = new TextEncoder()
  const material = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveKey'])
  return await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: encoder.encode('classtime:secret-box') },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  )
}

export async function sealSecret(value: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH))
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await getKey(), new TextEncoder().encode(value))
  return Buffer.concat([iv, new Uint8Array(sealed)]).toString('base64url')
}

/** null bila tidak bisa dibuka, misalnya karena NUXT_APP_SECRET sudah diganti */
export async function openSecret(sealed: string): Promise<string | null> {
  const key = await getKey()
  const data = new Uint8Array(Buffer.from(sealed, 'base64url'))
  try {
    const value = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, IV_LENGTH) }, key, data.slice(IV_LENGTH))
    return new TextDecoder().decode(value)
  } catch {
    return null
  }
}

/**
 * Mengubah password menjadi kunci login dengan Argon2id, di browser. Hanya kunci ini yang dikirim,
 * dan server menyimpan hash-nya saja (lihat server/lib/login-key.ts).
 *
 * JANGAN mengubah SALT_PREFIX atau ARGON2_OPTIONS: semua admin jadi tidak bisa masuk, dan server
 * tidak bisa menghitung ulang karena tidak pernah tahu password-nya.
 */
const SALT_PREFIX = 'classtime:login:v1:'
const ARGON2_OPTIONS = {
  memorySize: 19456, // KiB
  iterations: 2,
  parallelism: 1,
  hashLength: 32
}

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

/** Salt diturunkan dari username, yang tidak bisa diubah. Jadi server tidak perlu ditanya lebih dulu. */
export async function createLoginKey(username: string, password: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('Buka situs ini lewat HTTPS untuk masuk')

  // Baru diunduh saat dipakai, karena hanya admin yang membutuhkannya
  const { argon2id } = await import('hash-wasm')
  const salt = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT_PREFIX + username.trim().toLowerCase()))
  // Huruf beraksen yang sama bisa ditulis dengan kode berbeda, tergantung perangkatnya
  const key = await argon2id({ ...ARGON2_OPTIONS, password: password.normalize('NFKC'), salt: new Uint8Array(salt), outputType: 'binary' })
  return toBase64Url(key)
}

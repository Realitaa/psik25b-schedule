/**
 * Password tidak pernah sampai ke server. Browser mengubahnya menjadi kunci login dengan Argon2id
 * (lihat app/utils/login-key.ts), karena Argon2 melebihi batas CPU Workers paket gratis.
 *
 * Kunci login setara dengan password, jadi yang disimpan hanya hash-nya. SHA-256 cukup di sini,
 * karena kunci login adalah 32 byte acak yang tidak bisa ditebak seperti password.
 */
const VERSION = 'v1'

const toBase64Url = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url')

async function digest(salt: Uint8Array, text: string): Promise<Uint8Array> {
  const data = new Uint8Array([...salt, ...new TextEncoder().encode(text)])
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data))
}

/** Lama pembandingannya tidak bergantung pada letak perbedaannya */
function isEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let difference = 0
  for (const [i, byte] of a.entries()) difference |= byte ^ b[i]!
  return difference === 0
}

/** `v1$<salt>$<hash>`, disimpan di users.password */
export async function createVerifier(loginKey: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return [VERSION, toBase64Url(salt), toBase64Url(await digest(salt, loginKey))].join('$')
}

export async function verifyLoginKey(loginKey: string, verifier: string): Promise<boolean> {
  const [version, salt, hash] = verifier.split('$')
  if (version !== VERSION || !salt || !hash) return false
  return isEqual(await digest(Buffer.from(salt, 'base64url'), loginKey), Buffer.from(hash, 'base64url'))
}

/** Untuk kode rahasia biasa. Di-hash dulu supaya panjangnya pun tidak terlihat dari waktunya. */
export async function isSameSecret(a: string, b: string): Promise<boolean> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return isEqual(await digest(salt, a), await digest(salt, b))
}

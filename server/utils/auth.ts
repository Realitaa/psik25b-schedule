import type { EventHandlerRequest, H3Event } from 'h3'
import type { UserSessionPayload } from '#shared/types'
import type { UserSelect } from '../db/schema'
import { userRepository } from '../repositories/user.repository'
import { ForbiddenException, UnauthorizedException } from './exceptions'

type Event = H3Event<EventHandlerRequest>

export const getClientIp = (event: Event) => getRequestHeader(event, 'cf-connecting-ip') || 'lokal'

export const toSessionUser = ({ id, username, name, role }: UserSelect): UserSessionPayload => ({ id, username, name, role })

/** Dipanggil setelah login, ganti nama, dan ganti password */
export async function saveSession(event: Event, user: UserSelect): Promise<void> {
  await setUserSession(event, { user: toSessionUser(user), secure: { sessionVersion: user.sessionVersion } })
}

/**
 * Cookie sesi bisa lebih lama umurnya daripada akunnya, jadi akun selalu dicocokkan dengan database.
 * undefined bila akunnya sudah dihapus atau password-nya sudah diganti di tempat lain.
 */
export async function findSessionUser(event: Parameters<typeof getUserSession>[0]): Promise<UserSelect | undefined> {
  const { user, secure } = await getUserSession(event)
  if (!user) return undefined
  const current = await userRepository.findById(user.id)
  return current && current.sessionVersion === secure?.sessionVersion ? current : undefined
}

export async function requireUser(event: Event): Promise<UserSelect> {
  const cached = event.context.currentUser as UserSelect | undefined
  if (cached) return cached
  const user = await findSessionUser(event)
  if (!user) {
    await clearUserSession(event)
    throw new UnauthorizedException('Silakan masuk terlebih dahulu')
  }
  event.context.currentUser = user
  return user
}

export async function requireSuperadmin(event: Event): Promise<UserSelect> {
  const user = await requireUser(event)
  if (user.role !== 'superadmin') throw new ForbiddenException('Hanya superadmin yang bisa mengelola admin')
  return user
}

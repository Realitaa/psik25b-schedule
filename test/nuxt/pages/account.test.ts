import { describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import type { UserRole } from '#shared/types'
import AccountPage from '~/pages/dashboard/account.vue'

const { session } = vi.hoisted(() => ({ session: { role: 'admin' as string } }))
mockNuxtImport('useUserSession', () => () => ({
  user: ref({ id: 1, username: 'ani', name: 'Ani', role: session.role as UserRole }),
  loggedIn: ref(true),
  fetch: async () => {}
}))

describe('account page', () => {
  it.each([['admin', true], ['superadmin', false]] as const)('offers account deletion to %s: %s', async (role, canDelete) => {
    session.role = role
    const wrapper = await mountSuspended(AccountPage)
    expect(wrapper.text()).toContain('Masuk sebagai ani')
    expect(wrapper.text()).toContain('Ganti password')
    expect(wrapper.text().includes('Hapus akun saya')).toBe(canDelete)
  })
})

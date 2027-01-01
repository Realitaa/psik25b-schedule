import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import LecturerList from '~/components/schedule/LecturerList.vue'

const lecturer = { id: 1, name: 'Dr. Budi', shortname: 'DB', nip: null, phone: null, simpegUrl: null, createdAt: null }

describe('LecturerList', () => {
  it('links to SIMPEG when the lecturer has a URL', async () => {
    const list = await mountSuspended(LecturerList, {
      props: { lecturers: [{ ...lecturer, simpegUrl: 'https://simpeg.kampus.ac.id/1' }] }
    })
    const link = list.get('a')
    expect(link.text()).toBe('Lihat SIMPEG')
    expect(link.attributes('href')).toBe('https://simpeg.kampus.ac.id/1')
  })

  it('shows no SIMPEG link without a URL', async () => {
    const list = await mountSuspended(LecturerList, { props: { lecturers: [lecturer] } })
    expect(list.text()).not.toContain('SIMPEG')
  })
})

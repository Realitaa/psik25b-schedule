import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { nextTick } from 'vue'
import DateField from '~/components/DateField.vue'
import TimeField from '~/components/TimeField.vue'

async function press(key: string) {
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await nextTick()
}

/** Android: nama tombolnya kosong, angkanya menyusul lewat beforeinput */
async function pressOnPhone(data: string) {
  await press('Unidentified')
  document.activeElement!.dispatchEvent(new InputEvent('beforeinput', { data, inputType: 'insertText', bubbles: true, cancelable: true }))
  await nextTick()
}

describe('DateField and TimeField', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it.each([['keyboard', press], ['phone keyboard', pressOnPhone]])('accept digits from a %s', async (_, type) => {
    const time = await mountSuspended(TimeField, { props: { modelValue: '08:00' }, attachTo: document.body })
    ;(time.get('[data-segment=hour]').element as HTMLElement).focus()
    for (const digit of '1') await type(digit)
    for (const digit of '3') await type(digit)
    expect(time.emitted('update:modelValue')?.at(-1)).toEqual(['13:00'])

    const date = await mountSuspended(DateField, { props: { modelValue: '2027-01-05' }, attachTo: document.body })
    ;(date.get('[data-segment=day]').element as HTMLElement).focus()
    for (const digit of '21') await type(digit)
    expect(date.emitted('update:modelValue')?.at(-1)).toEqual(['2027-01-21'])
  })

  it('shows an empty field and clears a filled one', async () => {
    const empty = await mountSuspended(DateField, { props: { modelValue: '', clearable: true } })
    expect(empty.find('[aria-label="Kosongkan tanggal"]').exists()).toBe(false)
    const filled = await mountSuspended(DateField, { props: { modelValue: '2027-01-05', clearable: true } })
    await filled.get('[aria-label="Kosongkan tanggal"]').trigger('click')
    expect(filled.emitted('update:modelValue')).toEqual([['']])
  })
})

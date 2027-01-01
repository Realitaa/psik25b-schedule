<script setup lang="ts">
import { z } from 'zod'
import type { AdminSelect } from '#shared/types'
import { nameSchema, newPasswordSchema, usernameSchema } from '#shared/utils/account'

/** create: admin baru, rename: ganti nama, password: buatkan password baru */
export type AdminModalMode = 'create' | 'rename' | 'password'

/** Password-nya diubah menjadi kunci login sebelum dikirim */
export interface AdminForm {
  name: string
  username: string
  password: string
}

const props = defineProps<{
  mode: AdminModalMode
  admin: AdminSelect | null
  loading?: boolean
}>()

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{
  (e: 'submit', form: AdminForm): void
}>()

const form = reactive<AdminForm>({ name: '', username: '', password: '' })
const errors = ref<Partial<Record<keyof AdminForm, string>>>({})

watch(open, (isOpen) => {
  if (!isOpen) return
  Object.assign(form, { name: props.admin?.name || '', username: '', password: '' })
  errors.value = {}
})

const fullSchema = z.object({ name: nameSchema, username: usernameSchema, password: newPasswordSchema })
const schemas = {
  create: fullSchema,
  rename: fullSchema.pick({ name: true }),
  password: fullSchema.pick({ password: true })
}
const title = computed(() => {
  const name = props.admin?.name || props.admin?.username
  return { create: 'Tambah admin', rename: `Ubah nama ${name}`, password: `Ganti password ${name}` }[props.mode]
})
const description = computed(() => ({
  create: 'Admin bisa mengelola semua data jadwal, tetapi tidak bisa mengelola admin lain.',
  rename: undefined,
  password: 'Admin ini langsung keluar dari semua perangkat dan harus masuk dengan password baru.'
}[props.mode]))

function submit() {
  const result = schemas[props.mode].safeParse(form)
  errors.value = {}
  if (!result.success) {
    for (const issue of result.error.issues) errors.value[issue.path[0] as keyof AdminForm] ??= issue.message
    return
  }
  emit('submit', { ...form, ...result.data })
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="title"
    :description="description"
    :loading="loading"
    @submit="submit"
  >
    <div class="flex flex-col gap-4">
      <UFormField
        v-if="mode !== 'password'"
        label="Nama"
        :error="errors.name"
        required
      >
        <UInput
          v-model="form.name"
          autocomplete="off"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-if="mode === 'create'"
        label="Username"
        help="Huruf kecil, angka, titik, garis bawah, atau tanda hubung. Tidak bisa diubah nanti."
        :error="errors.username"
        required
      >
        <UInput
          v-model="form.username"
          autocomplete="off"
          autocapitalize="none"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-if="mode !== 'rename'"
        :label="mode === 'create' ? 'Password' : 'Password baru'"
        help="Minimal 8 karakter. Sampaikan langsung ke orangnya, lalu minta ia menggantinya di Akun saya."
        :error="errors.password"
        required
      >
        <UInput
          v-model="form.password"
          type="password"
          autocomplete="new-password"
          size="xl"
          class="w-full"
        />
      </UFormField>
    </div>
  </FormModal>
</template>

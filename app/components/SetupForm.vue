<script setup lang="ts">
import { z } from 'zod'
import { newPasswordSchema } from '#shared/utils/account'
import { getApiErrorMessage } from '~/utils/error'
import { createLoginKey } from '~/utils/login-key'

const emit = defineEmits<{
  (e: 'done'): void
}>()
const toast = useToast()

const schema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi'),
  setupCode: z.string().min(1, 'Kode pembuka wajib diisi'),
  password: newPasswordSchema,
  confirmation: z.string()
}).refine(form => form.password === form.confirmation, { path: ['confirmation'], message: 'Belum sama dengan password baru' })
const form = reactive({ username: '', setupCode: '', password: '', confirmation: '' })
const loading = ref(false)

async function submit() {
  loading.value = true
  try {
    await $fetch('/api/auth/setup', {
      method: 'POST',
      body: { username: form.username, setupCode: form.setupCode, loginKey: await createLoginKey(form.username, form.password) }
    })
    emit('done')
  } catch (err) {
    toast.add({ title: 'Superadmin belum dibuat', description: getApiErrorMessage(err), color: 'error' })
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div>
    <h1 class="text-xl font-semibold text-highlighted">
      Siapkan superadmin
    </h1>
    <p class="mt-1 mb-6 text-muted">
      Situs ini belum punya superadmin. Langkah ini hanya sekali.
    </p>
    <UForm
      :schema="schema"
      :state="form"
      class="flex flex-col gap-4"
      @submit="submit"
    >
      <UFormField
        name="username"
        label="Username"
        help="Sama dengan USER0_USERNAME."
        required
      >
        <UInput
          v-model="form.username"
          autocomplete="username"
          autocapitalize="none"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="setupCode"
        label="Kode pembuka"
        help="Isi USER0_PASSWORD. Hanya dipakai sekali di sini."
        required
      >
        <UInput
          v-model="form.setupCode"
          type="password"
          autocomplete="off"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="password"
        label="Password baru"
        help="Minimal 8 karakter. Ini yang dipakai untuk masuk seterusnya."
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
      <UFormField
        name="confirmation"
        label="Ulangi password baru"
        required
      >
        <UInput
          v-model="form.confirmation"
          type="password"
          autocomplete="new-password"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UButton
        type="submit"
        label="Buat superadmin"
        size="xl"
        block
        :loading="loading"
      />
    </UForm>
  </div>
</template>

<script setup lang="ts">
import type { AuthFormField, FormSubmitEvent } from '@nuxt/ui'
import type { SetupStatus } from '#shared/types'
import { getApiErrorMessage } from '~/utils/error'
import { createLoginKey } from '~/utils/login-key'

definePageMeta({
  middleware: 'guest'
})

const { fetch: refreshSession } = useUserSession()
const router = useRouter()
const toast = useToast()

const fields: AuthFormField[] = [
  {
    name: 'username',
    type: 'text',
    label: 'Username',
    placeholder: 'Masukkan username',
    required: true,
    icon: 'i-lucide-user'
  },
  {
    name: 'password',
    type: 'password',
    label: 'Password',
    placeholder: 'Masukkan password',
    required: true,
    icon: 'i-lucide-lock'
  }
]

const loading = ref(false)

// Gagal memeriksa berarti formulir login biasa yang tampil
const { data: setup } = await useAsyncData('setup-status', () => $fetch<SetupStatus>('/api/auth/setup').catch(() => null))

async function enter() {
  await refreshSession()
  toast.add({
    title: 'Berhasil Login',
    description: 'Selamat datang kembali!',
    color: 'success'
  })
  await router.push('/dashboard')
}

async function onSubmit(event: FormSubmitEvent<{ username?: string, password?: string }>) {
  loading.value = true
  try {
    const { username = '', password = '' } = event.data
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { username, loginKey: await createLoginKey(username, password) }
    })
    await enter()
  } catch (err: unknown) {
    toast.add({
      title: 'Gagal Login',
      description: getApiErrorMessage(err, 'Username atau password salah'),
      color: 'error'
    })
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-[calc(100vh-12rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
    <UCard class="w-full max-w-md">
      <UAlert
        v-if="setup?.needed && !setup.ready"
        color="warning"
        variant="soft"
        icon="i-lucide-triangle-alert"
        title="Superadmin belum bisa disiapkan"
        description="USER0_USERNAME dan USER0_PASSWORD belum terbaca di server. Isi keduanya sebagai secret, lalu muat ulang halaman ini."
      />
      <SetupForm
        v-else-if="setup?.needed"
        @done="enter"
      />
      <UAuthForm
        v-else
        title="Masuk ke Akun"
        description="Masukkan kredensial Anda untuk mengakses sistem"
        icon="i-lucide-shield-check"
        :fields="fields"
        :loading="loading"
        :submit="{
          label: 'Masuk',
          color: 'primary',
          block: true
        }"
        @submit="onSubmit"
      />
    </UCard>
  </div>
</template>

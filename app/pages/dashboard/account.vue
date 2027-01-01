<script setup lang="ts">
import { z } from 'zod'
import { ROLE_LABELS, currentPasswordSchema, nameSchema, newPasswordSchema } from '#shared/utils/account'
import { getApiErrorMessage } from '~/utils/error'
import { createLoginKey } from '~/utils/login-key'

const { user, fetch: refreshSession } = useUserSession()
const { saving, save } = useAdminData()

// Nama
const profileSchema = z.object({ name: nameSchema })
const profile = reactive({ name: user.value?.name || '' })

async function saveName() {
  const saved = await save(() => $fetch('/api/account', { method: 'PUT', body: profile }), 'Nama disimpan')
  if (saved) await refreshSession()
}

// Password
const passwordSchema = z.object({
  currentPassword: currentPasswordSchema,
  newPassword: newPasswordSchema,
  confirmation: z.string()
}).refine(form => form.newPassword === form.confirmation, { path: ['confirmation'], message: 'Belum sama dengan password baru' })
const password = reactive({ currentPassword: '', newPassword: '', confirmation: '' })

async function savePassword() {
  const { currentPassword, newPassword } = password
  const { username } = user.value!
  const saved = await save(async () => await $fetch('/api/account/password', {
    method: 'PUT',
    body: { currentKey: await createLoginKey(username, currentPassword), newKey: await createLoginKey(username, newPassword) }
  }), 'Password diganti')
  if (saved) Object.assign(password, { currentPassword: '', newPassword: '', confirmation: '' })
}

// Hapus akun
const showDelete = ref(false)
const deletePassword = ref('')
watch(showDelete, () => {
  deletePassword.value = ''
})

const deleting = ref(false)
const toast = useToast()
async function deleteAccount() {
  deleting.value = true
  try {
    const loginKey = await createLoginKey(user.value!.username, deletePassword.value)
    await $fetch('/api/account/delete', { method: 'POST', body: { loginKey } })
    showDelete.value = false
    await refreshSession()
    toast.add({ title: 'Akun dihapus', color: 'success' })
    await navigateTo('/login')
  } catch (err) {
    toast.add({ title: 'Akun belum dihapus', description: getApiErrorMessage(err), color: 'error' })
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <div v-if="user">
    <DashboardPageTitle
      title="Akun saya"
      :description="`Masuk sebagai ${user.username}, ${ROLE_LABELS[user.role]}.`"
    />

    <div class="flex max-w-lg flex-col gap-12">
      <section aria-labelledby="ubah-nama">
        <h2
          id="ubah-nama"
          class="mb-4 font-display text-2xl font-semibold text-highlighted"
        >
          Nama
        </h2>
        <UForm
          :schema="profileSchema"
          :state="profile"
          class="flex flex-col gap-4"
          @submit="saveName"
        >
          <UFormField
            name="name"
            label="Nama"
            help="Tampil sebagai pembuat tugas, event, dan info."
            required
          >
            <UInput
              v-model="profile.name"
              autocomplete="name"
              size="xl"
              class="w-full"
            />
          </UFormField>
          <UButton
            type="submit"
            label="Simpan nama"
            size="xl"
            class="self-start"
            :loading="saving"
          />
        </UForm>
      </section>

      <section aria-labelledby="ubah-password">
        <h2
          id="ubah-password"
          class="mb-1 font-display text-2xl font-semibold text-highlighted"
        >
          Password
        </h2>
        <p class="mb-4 text-muted">
          Setelah diganti, perangkat lain harus masuk lagi.
        </p>
        <UForm
          :schema="passwordSchema"
          :state="password"
          class="flex flex-col gap-4"
          @submit="savePassword"
        >
          <!-- Supaya pengelola password menyimpannya di akun yang benar -->
          <input
            type="text"
            autocomplete="username"
            :value="user.username"
            class="hidden"
            readonly
          >
          <UFormField
            name="currentPassword"
            label="Password saat ini"
            required
          >
            <UInput
              v-model="password.currentPassword"
              type="password"
              autocomplete="current-password"
              size="xl"
              class="w-full"
            />
          </UFormField>
          <UFormField
            name="newPassword"
            label="Password baru"
            help="Minimal 8 karakter."
            required
          >
            <UInput
              v-model="password.newPassword"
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
              v-model="password.confirmation"
              type="password"
              autocomplete="new-password"
              size="xl"
              class="w-full"
            />
          </UFormField>
          <UButton
            type="submit"
            label="Ganti password"
            size="xl"
            class="self-start"
            :loading="saving"
          />
        </UForm>
      </section>

      <section
        v-if="user.role !== 'superadmin'"
        aria-labelledby="hapus-akun"
      >
        <h2
          id="hapus-akun"
          class="mb-1 font-display text-2xl font-semibold text-highlighted"
        >
          Hapus akun
        </h2>
        <p class="mb-4 text-muted">
          Jadwal, tugas, dan data lain yang pernah Anda buat tetap ada.
        </p>
        <UButton
          label="Hapus akun saya"
          color="error"
          variant="soft"
          size="xl"
          @click="showDelete = true"
        />
        <FormModal
          v-model:open="showDelete"
          title="Hapus akun Anda?"
          description="Anda langsung keluar dan tidak bisa masuk lagi. Ini tidak bisa dibatalkan."
          submit-label="Hapus akun"
          submit-color="error"
          :loading="deleting"
          :disabled="!deletePassword"
          @submit="deleteAccount"
        >
          <UFormField
            label="Password saat ini"
            required
          >
            <UInput
              v-model="deletePassword"
              type="password"
              autocomplete="current-password"
              size="xl"
              class="w-full"
            />
          </UFormField>
        </FormModal>
      </section>
    </div>
  </div>
</template>

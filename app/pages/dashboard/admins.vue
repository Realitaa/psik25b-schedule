<script setup lang="ts">
import type { AdminSelect } from '#shared/types'
import type { AdminForm, AdminModalMode } from '~/components/dashboard/AdminModal.vue'
import { formatIndonesianDate } from '#shared/utils/date'
import { getApiErrorMessage } from '~/utils/error'
import { createLoginKey } from '~/utils/login-key'

definePageMeta({
  middleware: 'superadmin'
})

const { saving, save } = useAdminData()
const { data: admins, error, refresh } = await useAsyncData('admins', () => $fetch<AdminSelect[]>('/api/admins'))

const open = ref(false)
const mode = ref<AdminModalMode>('create')
const selected = ref<AdminSelect | null>(null)

function show(nextMode: AdminModalMode, admin: AdminSelect | null = null) {
  mode.value = nextMode
  selected.value = admin
  open.value = true
}

async function submit({ name, username, password }: AdminForm) {
  const id = selected.value?.id
  // Kunci login bergantung pada username pemiliknya
  const getKey = () => createLoginKey(selected.value?.username ?? username, password)
  const saved = mode.value === 'create'
    ? await save<unknown>(async () => await $fetch('/api/admins', { method: 'POST', body: { name, username, loginKey: await getKey() } }), 'Admin ditambahkan')
    : mode.value === 'rename'
      ? await save<unknown>(() => $fetch(`/api/admins/${id}`, { method: 'PUT', body: { name } }), 'Nama disimpan')
      : await save<unknown>(async () => await $fetch(`/api/admins/${id}/password`, { method: 'PUT', body: { loginKey: await getKey() } }), 'Password diganti')
  if (!saved) return
  open.value = false
  await refresh()
}

async function remove(id: number) {
  await save<unknown>(() => $fetch(`/api/admins/${id}`, { method: 'DELETE' }), 'Admin dihapus')
  await refresh()
}

// SQLite menyimpan waktu UTC tanpa penanda zona
const formatCreated = (value: string) => formatIndonesianDate(`${value.replace(' ', 'T')}Z`, { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric' })
</script>

<template>
  <div>
    <DashboardPageTitle
      title="Admin"
      description="Admin mengelola jadwal dan data lainnya. Hanya Anda yang bisa menambah atau menghapus admin."
    >
      <UButton
        label="Tambah admin"
        size="xl"
        @click="show('create')"
      />
    </DashboardPageTitle>

    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Daftar admin belum bisa dimuat"
      :description="getApiErrorMessage(error)"
      :actions="[{ label: 'Coba lagi', color: 'neutral', variant: 'soft', onClick: () => refresh() }]"
    />
    <ul
      v-else-if="admins?.length"
      class="flex flex-col gap-1.5"
    >
      <li
        v-for="admin in admins"
        :key="admin.id"
        class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-sm bg-elevated py-2 pr-1.5 pl-4"
      >
        <div class="min-w-0 flex-[1_1_14rem]">
          <p class="font-semibold break-words text-highlighted">
            {{ admin.name || admin.username }}
          </p>
          <p class="text-muted">
            {{ [admin.username, admin.createdAt && `sejak ${formatCreated(admin.createdAt)}`].filter(Boolean).join(', ') }}
          </p>
        </div>
        <div class="flex flex-wrap">
          <UButton
            label="Ubah nama"
            :aria-label="`Ubah nama ${admin.username}`"
            color="neutral"
            variant="ghost"
            size="xl"
            @click="show('rename', admin)"
          />
          <UButton
            label="Ganti password"
            :aria-label="`Ganti password ${admin.username}`"
            color="neutral"
            variant="ghost"
            size="xl"
            @click="show('password', admin)"
          />
          <DashboardConfirmButton
            label="Hapus"
            :title="`Hapus ${admin.name || admin.username}?`"
            description="Ia langsung kehilangan akses. Data yang pernah ia buat tetap ada. Ini tidak bisa dibatalkan."
            confirm-label="Hapus admin"
            @confirm="remove(admin.id)"
          />
        </div>
      </li>
    </ul>
    <p
      v-else
      class="text-muted"
    >
      Belum ada admin lain.
    </p>

    <DashboardAdminModal
      v-model:open="open"
      :mode="mode"
      :admin="selected"
      :loading="saving"
      @submit="submit"
    />
  </div>
</template>

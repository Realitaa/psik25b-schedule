<script setup lang="ts">
import type { PushTopic } from '#shared/types'
import { PUSH_TOPICS } from '#shared/utils/push'

const { status, busy, topics, enable, disable, setTopics } = usePushNotifications()
const toast = useToast()

const notices = {
  install: {
    icon: 'i-lucide-smartphone',
    title: 'Pasang aplikasi ini dulu',
    description: 'Di iPhone dan iPad, buka menu Bagikan di Safari, pilih Tambah ke Layar Utama, lalu nyalakan notifikasi dari aplikasi yang terpasang.'
  },
  unsupported: {
    icon: 'i-lucide-bell-off',
    title: 'Browser ini tidak mendukung notifikasi',
    description: 'Coba buka lewat versi terbaru Chrome, Edge, Firefox, atau Safari.'
  },
  denied: {
    icon: 'i-lucide-bell-off',
    title: 'Notifikasi diblokir di browser ini',
    description: 'Izinkan notifikasi untuk situs ini di pengaturan browser, lalu muat ulang halaman.'
  }
}
const notice = computed(() => status.value in notices ? notices[status.value as keyof typeof notices] : null)

async function attempt(action: () => Promise<void>, title: string) {
  try {
    await action()
  } catch (err) {
    console.error(err)
    toast.add({ title, description: 'Periksa koneksi internet, lalu coba lagi.', color: 'error' })
  }
}

const toggle = (on: boolean) => on
  ? attempt(enable, 'Notifikasi belum bisa dinyalakan')
  : attempt(disable, 'Notifikasi belum bisa dimatikan')

// Urutannya mengikuti daftar, bukan urutan klik
const choose = (values: PushTopic[]) => attempt(
  () => setTopics(PUSH_TOPICS.map(t => t.value).filter(value => values.includes(value))),
  'Pilihan belum tersimpan'
)
</script>

<template>
  <section
    v-if="status !== 'unconfigured'"
    id="notifications"
  >
    <h2 class="font-display text-2xl/tight font-semibold text-highlighted sm:text-3xl/tight">
      Notifikasi
    </h2>

    <UAlert
      v-if="notice"
      v-bind="notice"
      color="neutral"
      variant="soft"
      class="mt-6 max-w-2xl"
    />
    <template v-else>
      <USwitch
        :model-value="status === 'on'"
        :loading="busy"
        :disabled="busy"
        size="xl"
        label="Kirim notifikasi ke perangkat ini"
        description="Tidak perlu akun. Bisa dimatikan kapan saja."
        class="mt-6"
        @update:model-value="toggle"
      />
      <UCheckboxGroup
        v-if="status === 'on'"
        :model-value="topics"
        :items="PUSH_TOPICS"
        legend="Yang ingin diterima"
        size="xl"
        class="mt-8"
        :ui="{ legend: 'mb-4 text-lg font-bold text-highlighted', fieldset: 'grid gap-x-16 gap-y-4 md:grid-cols-2' }"
        @update:model-value="choose"
      />
      <p
        v-if="status === 'on' && topics.length === 0"
        role="status"
        class="mt-4 text-muted"
      >
        Belum ada yang dipilih, jadi tidak ada notifikasi yang dikirim.
      </p>
    </template>
  </section>
</template>

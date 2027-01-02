<script setup lang="ts">
import type { AiSettingsSelect } from '#shared/types'
import { aiSettingsSchema } from '#shared/utils/ai'
import { getApiErrorMessage } from '~/utils/error'

definePageMeta({
  middleware: 'superadmin'
})

const { saving, save } = useAdminData()
const { data, error, refresh } = await useAsyncData('ai-settings', () => $fetch<{ settings: AiSettingsSelect | null }>('/api/ai/settings'))
const settings = computed(() => data.value?.settings)

const form = reactive({ baseUrl: '', model: '', apiKey: '' })
watch(settings, (value) => {
  Object.assign(form, { baseUrl: value?.baseUrl || '', model: value?.model || '', apiKey: '' })
}, { immediate: true })

const needsKey = computed(() => !settings.value?.hasKey || settings.value.baseUrl !== form.baseUrl.trim().replace(/\/+$/, ''))

const testing = ref(false)
const testResult = ref<{ ok: boolean, text: string } | null>(null)
watch(form, () => {
  testResult.value = null
})

async function test() {
  testing.value = true
  testResult.value = null
  try {
    await $fetch<unknown>('/api/ai/settings/test', { method: 'POST', body: form })
    testResult.value = { ok: true, text: 'Layanan AI menjawab dengan benar.' }
  } catch (err) {
    testResult.value = { ok: false, text: getApiErrorMessage(err) }
  } finally {
    testing.value = false
  }
}

async function submit() {
  const saved = await save<unknown>(() => $fetch('/api/ai/settings', { method: 'PUT', body: form }), 'Setelan AI disimpan')
  if (saved) await refresh()
}

async function remove() {
  await save<unknown>(() => $fetch('/api/ai/settings', { method: 'DELETE' }), 'Setelan AI dihapus')
  await refresh()
}
</script>

<template>
  <div>
    <DashboardPageTitle
      title="Setelan AI"
      description="Dipakai halaman Transkrip untuk menyarankan tugas, event, dan info. Layanan apa pun bisa dipakai selama mengikuti format API OpenAI."
    />

    <UAlert
      v-if="error"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="Setelan AI belum bisa dimuat"
      :description="getApiErrorMessage(error)"
      :actions="[{ label: 'Coba lagi', color: 'neutral', variant: 'soft', onClick: () => refresh() }]"
    />
    <UForm
      v-else
      :schema="aiSettingsSchema"
      :state="form"
      class="flex max-w-xl flex-col gap-5"
      @submit="submit"
    >
      <UAlert
        v-if="settings && !settings.hasKey"
        color="warning"
        variant="soft"
        icon="i-lucide-triangle-alert"
        title="Isi ulang kunci API"
        description="Kunci yang tersimpan tidak bisa dibuka lagi, karena rahasia situs ini sudah diganti."
      />
      <UFormField
        name="baseUrl"
        label="Alamat API"
        help="Tanpa /chat/completions di belakangnya."
        required
      >
        <UInput
          v-model="form.baseUrl"
          type="url"
          inputmode="url"
          placeholder="https://api.openai.com/v1"
          autocomplete="off"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="model"
        label="Nama model"
        help="Persis seperti di layanan AI-nya."
        required
      >
        <UInput
          v-model="form.model"
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
          size="xl"
          class="w-full"
        />
      </UFormField>
      <UFormField
        name="apiKey"
        label="Kunci API"
        :help="needsKey ? 'Disimpan terenkripsi, dan tidak bisa dilihat lagi setelah disimpan.' : 'Sudah tersimpan. Kosongkan bila tidak ingin menggantinya.'"
        :required="needsKey"
      >
        <UInput
          v-model="form.apiKey"
          type="password"
          autocomplete="off"
          :required="needsKey"
          size="xl"
          class="w-full"
        />
      </UFormField>

      <UAlert
        v-if="testResult"
        :color="testResult.ok ? 'success' : 'error'"
        variant="soft"
        :icon="testResult.ok ? 'i-lucide-circle-check' : 'i-lucide-circle-alert'"
        :title="testResult.ok ? 'Koneksi berhasil' : 'Koneksi gagal'"
        :description="testResult.text"
      />

      <div class="flex flex-wrap gap-2">
        <UButton
          type="submit"
          label="Simpan"
          size="xl"
          :loading="saving"
        />
        <UButton
          label="Uji koneksi"
          color="neutral"
          variant="soft"
          size="xl"
          :loading="testing"
          :disabled="!form.baseUrl || !form.model || (needsKey && !form.apiKey)"
          @click="test"
        />
        <DashboardConfirmButton
          v-if="settings"
          label="Hapus setelan"
          title="Hapus setelan AI?"
          description="Tombol Dengan AI di halaman Transkrip tidak bisa dipakai sampai setelannya diisi lagi."
          confirm-label="Hapus setelan"
          @confirm="remove"
        />
      </div>
    </UForm>
  </div>
</template>

<script setup lang="ts">
import { MAX_TRANSCRIPT_LENGTH } from '#shared/utils/ai'
import { ASR_LANGUAGES, type AsrLanguage } from '~/utils/asr-models'
import { textToHtml } from '~/utils/tiptap'

const { data } = useAdminData()
const { user } = useUserSession()
const timetable = computed(() => data.value!.timetable)

// Bertahan saat pindah menu, tetapi tidak disimpan di perangkat
const text = useState('transcript-text', () => '')
const language = ref<AsrLanguage>('id')
const { step, progress, download, error, transcribe, cancel } = useTranscriber(text)
const isBusy = computed(() => step.value !== 'idle')
const fileName = ref('')
const isFinished = ref(false)

const fileInput = useTemplateRef<HTMLInputElement>('fileInput')
const pendingFile = shallowRef<File | null>(null)
const showReplace = ref(false)

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // supaya berkas yang sama bisa dipilih lagi
  if (!file) return
  pendingFile.value = file
  if (text.value.trim()) showReplace.value = true
  else start()
}

async function start() {
  const file = pendingFile.value!
  showReplace.value = false
  pendingFile.value = null
  fileName.value = file.name
  isFinished.value = false
  isFinished.value = await transcribe(file, language.value)
}

const formatMb = (bytes: number) => (bytes / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 0 })
const statusText = computed(() => ({
  idle: '',
  downloading: `Mengunduh model bahasa: ${formatMb(download.value.received)} dari ${formatMb(download.value.total)} MB. Cukup sekali di perangkat ini.`,
  preparing: 'Menyiapkan rekaman…',
  transcribing: `Mentranskrip: ${Math.floor(progress.value * 100)}%`
})[step.value])

// Tambahkan ke mata kuliah
const subjectId = ref(timetable.value.subjects[0]?.id)
const hasText = computed(() => !isBusy.value && text.value.trim() !== '')
const showForm = ref(false)
const showSuggestions = ref(false)
const isTooLong = computed(() => text.value.trim().length > MAX_TRANSCRIPT_LENGTH)
const { data: ai } = await useAsyncData('ai-status', () => $fetch<{ ready: boolean }>('/api/ai/status').catch(() => null))
const description = computed(() => `<p>Hasil Transkrip:</p>${textToHtml(text.value)}`)
</script>

<template>
  <div>
    <DashboardPageTitle
      title="Transkrip"
      description="Ubah rekaman kuliah menjadi teks, lalu tambahkan ke mata kuliah. Teksnya juga bisa Anda ketik atau tempel sendiri."
    />

    <div class="flex flex-col gap-10">
      <section aria-labelledby="rekaman">
        <h2
          id="rekaman"
          class="mb-4 font-display text-2xl font-semibold text-highlighted"
        >
          Rekaman
        </h2>
        <div class="flex flex-wrap items-end gap-4">
          <UFormField
            label="Bahasa di rekaman"
            class="w-full sm:w-64"
          >
            <USelect
              v-model="language"
              :items="ASR_LANGUAGES"
              :disabled="isBusy"
              size="xl"
              class="w-full"
            />
          </UFormField>
          <input
            ref="fileInput"
            type="file"
            accept="audio/*,video/*"
            aria-label="Berkas rekaman"
            class="hidden"
            @change="pick"
          >
          <UButton
            label="Pilih audio atau video"
            icon="i-lucide-upload"
            size="xl"
            :disabled="isBusy"
            @click="fileInput?.click()"
          />
        </div>

        <div
          v-if="isBusy"
          class="mt-5 rounded-sm bg-elevated p-4"
        >
          <p class="font-semibold wrap-anywhere text-highlighted">
            {{ fileName }}
          </p>
          <div class="mt-1 mb-3 flex flex-wrap items-center justify-between gap-2">
            <p class="text-muted tabular-nums">
              {{ statusText }}
            </p>
            <UButton
              label="Batal"
              color="neutral"
              variant="outline"
              size="xl"
              @click="cancel"
            />
          </div>
          <UProgress
            :model-value="step === 'preparing' ? null : progress * 100"
            aria-label="Kemajuan transkripsi"
          />
        </div>
        <UAlert
          v-else-if="error"
          color="error"
          variant="soft"
          icon="i-lucide-circle-alert"
          title="Rekaman belum bisa ditranskrip"
          :description="error"
          class="mt-5"
        />
        <p
          v-else-if="isFinished"
          role="status"
          class="mt-4 wrap-anywhere text-muted"
        >
          Selesai: {{ fileName }}. Periksa hasilnya, karena bisa ada kata yang salah dengar.
        </p>
        <p
          v-else
          class="mt-4 max-w-[65ch] text-muted"
        >
          Rekaman diproses di perangkat ini dan tidak dikirim ke mana pun. Model bahasanya, sekitar 35 MB, diunduh sekali lalu disimpan.
        </p>
      </section>

      <section aria-labelledby="tambahkan">
        <h2
          id="tambahkan"
          class="mb-4 font-display text-2xl font-semibold text-highlighted"
        >
          Tambahkan ke mata kuliah
        </h2>
        <p
          v-if="timetable.subjects.length === 0"
          class="text-muted"
        >
          Belum ada mata kuliah di semester ini.
        </p>
        <template v-else>
          <div class="flex flex-wrap items-end gap-3">
            <UFormField
              label="Mata kuliah"
              class="w-full sm:w-64"
            >
              <USelect
                v-model="subjectId"
                :items="timetable.subjects.map(s => ({ label: s.name, value: s.id }))"
                size="xl"
                class="w-full"
              />
            </UFormField>
            <UButton
              label="Tanpa AI"
              icon="i-lucide-square-pen"
              color="neutral"
              variant="outline"
              size="xl"
              :disabled="!hasText"
              @click="showForm = true"
            />
            <UButton
              label="Dengan AI"
              icon="i-lucide-sparkles"
              size="xl"
              :disabled="!hasText || !ai?.ready || isTooLong"
              @click="showSuggestions = true"
            />
          </div>
          <p class="mt-3 max-w-[65ch] text-muted">
            <template v-if="isTooLong">
              Transkripnya terlalu panjang untuk AI. Maksimal {{ MAX_TRANSCRIPT_LENGTH.toLocaleString('id-ID') }} karakter.
            </template>
            <template v-else-if="ai?.ready">
              Dengan AI, teks transkrip dikirim ke layanan AI untuk dicari tugas, event, dan infonya. Anda memeriksanya dulu sebelum disimpan.
            </template>
            <template v-else-if="ai && user?.role === 'superadmin'">
              Dengan AI bisa dipakai setelah Anda mengisi
              <ULink
                to="/dashboard/ai"
                class="font-semibold text-highlighted underline underline-offset-4"
              >Setelan AI</ULink>.
            </template>
            <template v-else-if="ai">
              Dengan AI bisa dipakai setelah superadmin mengisi Setelan AI.
            </template>
            <template v-else>
              Status layanan AI belum bisa diperiksa. Muat ulang halaman untuk mencoba lagi.
            </template>
          </p>
        </template>
      </section>

      <section aria-labelledby="hasil">
        <h2
          id="hasil"
          class="mb-4 font-display text-2xl font-semibold text-highlighted"
        >
          Hasil transkrip
        </h2>
        <UTextarea
          v-model="text"
          aria-labelledby="hasil"
          placeholder="Hasil transkrip muncul di sini. Anda juga bisa mengetik atau menempel teks."
          :readonly="isBusy"
          :rows="16"
          size="xl"
          class="w-full"
        />
      </section>
    </div>

    <UModal
      v-model:open="showReplace"
      title="Ganti teks yang sekarang?"
      description="Hasil transkrip yang baru akan menggantikan teks yang ada."
    >
      <template #footer>
        <div class="flex w-full flex-wrap justify-end gap-2">
          <UButton
            label="Batal"
            color="neutral"
            variant="soft"
            size="xl"
            @click="showReplace = false"
          />
          <UButton
            label="Ganti teks"
            size="xl"
            @click="start"
          />
        </div>
      </template>
    </UModal>

    <template v-if="subjectId">
      <DashboardEventModal
        v-model:open="showForm"
        :event="null"
        :defaults="{ subjectId, kind: 'task', description }"
        :timetable="timetable"
      />
      <DashboardAiSuggestionsModal
        v-model:open="showSuggestions"
        :subject-id="subjectId"
        :transcript="text"
        :timetable="timetable"
      />
    </template>
  </div>
</template>

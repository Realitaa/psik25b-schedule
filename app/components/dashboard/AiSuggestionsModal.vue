<script setup lang="ts">
import type { AiSuggestion, AiSuggestions, Timetable } from '#shared/types'
import { EVENT_KINDS } from '#shared/utils/event'
import { getApiErrorMessage } from '~/utils/error'
import { createEventForm, getDescriptionProblem, toEventBody, type EventForm } from '~/utils/event-form'
import { uploadEmbeddedImages } from '~/utils/image-upload'
import { textToHtml } from '~/utils/tiptap'

interface Item {
  id: number
  suggestion: AiSuggestion
  form: EventForm
}

const props = defineProps<{
  subjectId: number
  transcript: string
  timetable: Timetable
}>()

const open = defineModel<boolean>('open', { required: true })
const { saving, save, load } = useAdminData()

const loading = ref(false)
const error = ref('')
const summary = ref('')
const items = ref<Item[]>([])
const notify = ref(true)
let request: AbortController | null = null

const subjectName = computed(() => props.timetable.subjects.find(s => s.id === props.subjectId)?.name)

function toForm({ kind, title, description, date, timeStart, timeEnd, place }: AiSuggestion): EventForm {
  const shared = { subjectId: props.subjectId, title, description: textToHtml(description) }
  return createEventForm(kind, kind === 'event'
    ? { ...shared, eventDate: date || '', timeStart: timeStart || '', timeEnd: timeEnd || '', place: place || '' }
    : { ...shared, deadlineDate: date || '', deadlineTime: timeStart || '23:59' })
}

async function suggest() {
  request?.abort()
  const controller = request = new AbortController()
  loading.value = true
  error.value = ''
  items.value = []
  try {
    const result = await $fetch<AiSuggestions>('/api/ai/suggestions', {
      method: 'POST',
      body: { subjectId: props.subjectId, transcript: props.transcript },
      signal: controller.signal
    })
    summary.value = result.summary
    items.value = result.items.map((suggestion, id) => ({ id, suggestion, form: toForm(suggestion) }))
  } catch (err) {
    if (!controller.signal.aborted) error.value = getApiErrorMessage(err)
  } finally {
    if (request === controller) loading.value = false
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    notify.value = true
    suggest()
  } else {
    request?.abort()
  }
}, { immediate: true })
onBeforeUnmount(() => request?.abort())

function getProblem({ form }: Item): string {
  if (!form.title.trim()) return 'Isi judulnya.'
  if (form.kind === 'event' && !form.eventDate) return 'Isi tanggalnya, atau hapus saran ini.'
  if (form.kind === 'event' && form.timeEnd && !form.timeStart) return 'Isi juga jam mulainya.'
  if (form.kind === 'event' && form.timeEnd && form.timeStart >= form.timeEnd) return 'Jam selesai harus setelah jam mulai.'
  return getDescriptionProblem(form)
}
const problems = computed(() => items.value.map(getProblem))
const problemCount = computed(() => problems.value.filter(Boolean).length)

async function submit() {
  const total = items.value.length
  const saved = await save(async () => {
    // Yang sudah tersimpan langsung keluar dari daftar, supaya mencoba lagi tidak menggandakannya
    for (const { id, form } of [...items.value]) {
      form.description = await uploadEmbeddedImages(form.description)
      await $fetch<unknown>('/api/events', { method: 'POST', body: { subjectId: props.subjectId, ...toEventBody(form), notify: notify.value } })
      items.value = items.value.filter(item => item.id !== id)
    }
    return true
  }, `${total} data ditambahkan ke ${subjectName.value}`)
  if (saved) open.value = false
  else if (items.value.length < total) await load()
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="`Saran AI: ${subjectName}`"
    :dismissible="false"
    :close="!saving"
    :ui="{ content: items.length && !loading ? 'sm:max-w-6xl' : '', header: 'shrink-0', footer: 'shrink-0' }"
  >
    <template #body>
      <div
        v-if="loading"
        role="status"
        class="flex flex-col items-center gap-3 py-10 text-center"
      >
        <UIcon
          name="i-lucide-loader-circle"
          class="size-10 animate-spin text-primary"
        />
        <p class="text-lg font-semibold text-highlighted">
          AI sedang membaca transkrip
        </p>
        <p class="max-w-[45ch] text-muted">
          Tugas, event, dan info yang disebut di dalamnya sedang dikumpulkan. Ini bisa memakan waktu sampai dua menit.
        </p>
      </div>

      <UAlert
        v-else-if="error"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        title="Saran AI belum berhasil dibuat"
        :description="error"
      />

      <div
        v-else-if="items.length === 0"
        class="py-6"
      >
        <p class="text-lg font-semibold text-highlighted">
          Tidak ada yang perlu ditambahkan
        </p>
        <p class="mt-1 text-muted">
          {{ summary || 'AI tidak menemukan tugas, event, atau info di transkrip ini.' }}
        </p>
      </div>

      <div
        v-else
        class="grid grid-cols-1 items-start gap-8 lg:grid-cols-[2fr_3fr]"
      >
        <section
          aria-labelledby="tafsiran-ai"
          class="lg:sticky lg:top-0"
        >
          <h3
            id="tafsiran-ai"
            class="font-display text-xl font-semibold text-highlighted"
          >
            Yang ditemukan AI
          </h3>
          <p class="mt-2">
            {{ summary }}
          </p>
          <ol class="mt-5 flex flex-col gap-5">
            <li
              v-for="({ id, suggestion, form }, index) in items"
              :key="id"
            >
              <p class="font-semibold text-highlighted">
                {{ index + 1 }}. {{ form.title || suggestion.title }}
              </p>
              <p
                v-if="suggestion.reason"
                class="text-muted"
              >
                {{ suggestion.reason }}
              </p>
              <blockquote
                v-if="suggestion.quote"
                class="mt-2 border-l-2 border-accented pl-3 wrap-anywhere"
              >
                {{ suggestion.quote }}
                <span
                  v-if="!suggestion.isQuoteFound"
                  class="mt-1 flex gap-1.5 text-sm font-semibold text-highlighted"
                >
                  <UIcon
                    name="i-lucide-triangle-alert"
                    class="mt-0.5 size-4 shrink-0 text-warning"
                  />
                  Kutipan ini tidak persis sama dengan transkrip. Periksa lagi.
                </span>
              </blockquote>
            </li>
          </ol>
        </section>

        <form
          id="ai-suggestions-form"
          class="flex min-w-0 flex-col gap-4"
          @submit.prevent="submit"
        >
          <fieldset
            v-for="(item, index) in items"
            :key="item.id"
            :disabled="saving"
            class="min-w-0 rounded-sm border border-accented p-4"
          >
            <legend class="sr-only">
              Saran {{ index + 1 }}
            </legend>
            <div class="mb-3 flex items-center justify-between gap-3">
              <p class="font-display text-lg font-semibold text-highlighted">
                {{ index + 1 }}. {{ EVENT_KINDS[item.form.kind].label }}
              </p>
              <UButton
                label="Hapus"
                :aria-label="`Hapus saran ${index + 1}`"
                color="error"
                variant="ghost"
                size="xl"
                @click="items = items.filter(({ id }) => id !== item.id)"
              />
            </div>
            <UAlert
              v-if="problems[index]"
              color="warning"
              variant="soft"
              icon="i-lucide-triangle-alert"
              :title="problems[index]"
              class="mb-4"
              :ui="{ title: 'text-highlighted' }"
            />
            <DashboardEventFields
              v-model="item.form"
              :timetable="timetable"
            />
          </fieldset>
        </form>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-end gap-x-6 gap-y-3">
        <DashboardNotifySwitch
          v-if="items.length"
          v-model="notify"
          class="mr-auto"
        />
        <p
          v-if="problemCount"
          class="text-muted"
        >
          {{ problemCount }} saran belum lengkap
        </p>
        <div class="flex gap-2">
          <UButton
            :label="loading || items.length ? 'Batal' : 'Tutup'"
            color="neutral"
            variant="soft"
            size="xl"
            :disabled="saving"
            @click="open = false"
          />
          <UButton
            v-if="error"
            label="Coba lagi"
            size="xl"
            @click="suggest"
          />
          <UButton
            v-if="items.length"
            type="submit"
            form="ai-suggestions-form"
            :label="items.length === 1 ? 'Simpan' : `Simpan semua (${items.length})`"
            size="xl"
            :loading="saving"
            :disabled="problemCount > 0"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>

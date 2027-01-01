<script setup lang="ts">
import type { CreateEventPresetDTO, EventPresetSelect } from '#shared/types'

const { data, saving, save } = useAdminData()
const open = ref(false)
const editing = ref<EventPresetSelect | null>(null)

function edit(preset: EventPresetSelect | null) {
  editing.value = preset
  open.value = true
}

async function submit(form: CreateEventPresetDTO, id: number | null) {
  const saved = id === null
    ? await save<unknown>(() => $fetch('/api/event-presets', { method: 'POST', body: form }), 'Jenis ditambahkan')
    : await save<unknown>(() => $fetch(`/api/event-presets/${id}`, { method: 'PUT', body: form }), 'Jenis disimpan')
  if (saved) open.value = false
}

const remove = (id: number) => save<unknown>(() => $fetch(`/api/event-presets/${id}`, { method: 'DELETE' }), 'Jenis dihapus')
</script>

<template>
  <div>
    <DashboardPageTitle
      title="Tugas dan event"
      description="Dari semua mata kuliah semester ini."
    />
    <p
      v-if="data!.timetable.subjects.length === 0"
      class="mb-10 text-muted"
    >
      Tambahkan mata kuliah dulu, baru tugas dan event-nya.
    </p>
    <DashboardEventManager />

    <section
      class="mt-14"
      aria-labelledby="jenis"
    >
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="jenis"
            class="font-display text-2xl font-semibold text-highlighted"
          >
            Jenis
          </h2>
          <p class="text-muted">
            Nama, warna, dan ikon yang bisa dipakai berulang, misalnya Ujian atau Presentasi.
          </p>
        </div>
        <UButton
          label="Tambah jenis"
          color="neutral"
          variant="soft"
          size="xl"
          @click="edit(null)"
        />
      </div>
      <ul class="flex flex-col gap-1.5">
        <li
          v-for="preset in data!.presets"
          :key="preset.id"
          class="flex items-center gap-3 rounded-sm bg-elevated py-1.5 pr-1.5 pl-4"
        >
          <UIcon
            :name="preset.icon"
            class="size-5 shrink-0"
            :style="{ color: preset.color }"
          />
          <span class="min-w-0 flex-1 font-semibold text-highlighted">{{ preset.name }}</span>
          <UButton
            label="Ubah"
            :aria-label="`Ubah jenis ${preset.name}`"
            color="neutral"
            variant="ghost"
            size="xl"
            @click="edit(preset)"
          />
          <DashboardConfirmButton
            label="Hapus"
            :title="`Hapus jenis ${preset.name}?`"
            description="Tugas dan event yang sudah memakainya tidak ikut terhapus."
            confirm-label="Hapus jenis"
            @confirm="remove(preset.id)"
          />
        </li>
      </ul>
    </section>

    <DashboardEventPresetModal
      v-model:open="open"
      :preset="editing"
      :loading="saving"
      @submit="submit"
    />
  </div>
</template>

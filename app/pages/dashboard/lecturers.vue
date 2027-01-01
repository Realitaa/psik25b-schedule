<script setup lang="ts">
import type { CreateLecturerDTO, LecturerSelect } from '#shared/types'

const { data, saving, save } = useAdminData()
const open = ref(false)
const editing = ref<LecturerSelect | null>(null)

function edit(lecturer: LecturerSelect | null) {
  editing.value = lecturer
  open.value = true
}

async function submit(form: CreateLecturerDTO, id: number | null) {
  const saved = id === null
    ? await save<unknown>(() => $fetch('/api/lecturers', { method: 'POST', body: form }), 'Dosen ditambahkan')
    : await save<unknown>(() => $fetch(`/api/lecturers/${id}`, { method: 'PUT', body: form }), 'Dosen disimpan')
  if (saved) open.value = false
}

const remove = (id: number) => save<unknown>(() => $fetch(`/api/lecturers/${id}`, { method: 'DELETE' }), 'Dosen dihapus')
</script>

<template>
  <div>
    <DashboardPageTitle title="Dosen">
      <UButton
        label="Tambah dosen"
        size="xl"
        @click="edit(null)"
      />
    </DashboardPageTitle>
    <ul class="flex flex-col gap-1.5">
      <li
        v-for="lecturer in data!.lecturers"
        :key="lecturer.id"
        class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-sm bg-elevated py-2 pr-1.5 pl-4"
      >
        <div class="min-w-0 flex-[1_1_14rem]">
          <p class="font-semibold text-highlighted">
            {{ lecturer.name }} <span class="font-normal text-muted">({{ lecturer.shortname }})</span>
          </p>
          <p class="text-muted tabular-nums">
            {{ [lecturer.nip && `NIP ${lecturer.nip}`, lecturer.phone].filter(Boolean).join(', ') || 'Kontak belum diisi' }}
          </p>
          <ULink
            v-if="lecturer.simpegUrl"
            :to="lecturer.simpegUrl"
            target="_blank"
            :aria-label="`Lihat SIMPEG ${lecturer.name}`"
            class="underline underline-offset-2"
          >
            Lihat SIMPEG
          </ULink>
        </div>
        <div class="flex">
          <UButton
            label="Ubah"
            :aria-label="`Ubah ${lecturer.name}`"
            color="neutral"
            variant="ghost"
            size="xl"
            @click="edit(lecturer)"
          />
          <DashboardConfirmButton
            label="Hapus"
            :title="`Hapus ${lecturer.name}?`"
            description="Namanya juga hilang dari semua mata kuliah. Ini tidak bisa dibatalkan."
            confirm-label="Hapus dosen"
            @confirm="remove(lecturer.id)"
          />
        </div>
      </li>
    </ul>
    <p
      v-if="data!.lecturers.length === 0"
      class="text-muted"
    >
      Belum ada dosen. Tambahkan dosen pertama untuk memilihnya di mata kuliah.
    </p>
    <DashboardLecturerModal
      v-model:open="open"
      :lecturer="editing"
      :loading="saving"
      @submit="submit"
    />
  </div>
</template>

<script setup lang="ts">
import type { LecturerSelect } from '#shared/types'

defineProps<{
  lecturers: LecturerSelect[]
}>()

const { formatWhatsAppLink } = useWhatsApp()
</script>

<template>
  <section id="dosen">
    <h2 class="font-display text-2xl/tight font-semibold text-highlighted sm:text-3xl/tight">
      Dosen
    </h2>
    <ul
      v-if="lecturers.length"
      class="mt-6 grid gap-x-16 gap-y-6 md:grid-cols-2"
    >
      <li
        v-for="lecturer in lecturers"
        :key="lecturer.id"
        class="flex flex-wrap items-center justify-between gap-x-6 gap-y-1"
      >
        <div class="min-w-0">
          <h3 class="text-lg/snug font-semibold text-highlighted">
            {{ lecturer.name }} <span class="font-normal text-muted">({{ lecturer.shortname }})</span>
          </h3>
          <p
            v-if="lecturer.nip"
            class="text-muted tabular-nums"
          >
            NIP {{ lecturer.nip }}
          </p>
        </div>
        <UButton
          v-if="lecturer.phone"
          :to="formatWhatsAppLink(lecturer.phone)"
          target="_blank"
          icon="i-simple-icons-whatsapp"
          color="neutral"
          variant="soft"
          size="xl"
          :label="lecturer.phone"
          :aria-label="`WhatsApp ${lecturer.name}, ${lecturer.phone}`"
          class="tabular-nums"
        />
      </li>
    </ul>
    <p
      v-else
      class="mt-4 text-muted"
    >
      Belum ada data dosen.
    </p>
  </section>
</template>

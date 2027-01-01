<script setup lang="ts">
import { GUIDE_SECTIONS } from '~/utils/guide'

const { appName } = useRuntimeConfig().public
const { loggedIn } = useUserSession()

useSeoMeta({
  title: `Panduan | ${appName}`,
  description: 'Cara membaca jadwal, menerima notifikasi, dan mengelola situs ini sebagai admin.'
})

// Gambar untuk tema yang tidak dipakai disembunyikan, dan karena lazy tidak ikut diunduh
const themes = [
  { name: 'light', class: 'block dark:hidden' },
  { name: 'dark', class: 'hidden dark:block' }
]

const links = GUIDE_SECTIONS.map(section => ({ label: section.title, to: `#${section.id}`, active: false }))
</script>

<template>
  <UContainer class="pt-8 pb-20 sm:pt-12">
    <DashboardPageTitle
      title="Panduan"
      description="Bagian pertama untuk mahasiswa, sisanya untuk admin. Nama yang tebal sama dengan tulisan di layar."
    >
      <UButton
        :to="loggedIn ? '/dashboard' : '/login'"
        :label="loggedIn ? 'Buka Kelola' : 'Masuk'"
        size="xl"
      />
    </DashboardPageTitle>

    <div class="flex flex-col gap-x-16 gap-y-10 lg:flex-row lg:items-start">
      <UNavigationMenu
        :items="links"
        orientation="vertical"
        color="neutral"
        aria-label="Isi panduan"
        class="lg:sticky lg:top-[calc(var(--ui-header-height)+1rem)] lg:w-60 lg:shrink-0"
        :ui="{ link: 'text-base font-semibold px-3 py-2' }"
      />

      <div class="flex min-w-0 max-w-[65ch] flex-1 flex-col gap-16">
        <section
          v-for="section in GUIDE_SECTIONS"
          :id="section.id"
          :key="section.id"
          :aria-labelledby="`${section.id}-title`"
        >
          <h2
            :id="`${section.id}-title`"
            class="font-display text-2xl/tight font-semibold text-highlighted sm:text-3xl/tight"
          >
            {{ section.title }}
          </h2>
          <p class="mt-2 text-lg text-muted">
            {{ section.text }}
          </p>

          <div
            v-for="topic in section.topics"
            :key="topic.title"
            class="mt-8"
          >
            <h3 class="text-lg/snug font-bold text-highlighted">
              {{ topic.title }}
            </h3>
            <p
              v-if="topic.text"
              class="mt-2"
            >
              <GuideText :text="topic.text" />
            </p>
            <ol
              v-if="topic.steps"
              class="mt-3 flex list-decimal flex-col gap-2 pl-6 marker:font-semibold marker:text-muted"
            >
              <li
                v-for="step in topic.steps"
                :key="step"
                class="pl-1"
              >
                <GuideText :text="step" />
              </li>
            </ol>
            <template v-if="topic.image">
              <a
                v-for="theme in themes"
                :key="theme.name"
                :href="`/images/guide/${topic.image.name}-${theme.name}.webp`"
                target="_blank"
                :aria-label="`Perbesar gambar: ${topic.image.alt}`"
                :class="['mt-4 overflow-hidden rounded-sm border border-default', theme.class]"
              >
                <img
                  :src="`/images/guide/${topic.image.name}-${theme.name}.webp`"
                  :alt="topic.image.alt"
                  :width="topic.image.width"
                  :height="topic.image.height"
                  loading="lazy"
                  decoding="async"
                  class="h-auto w-full"
                >
              </a>
            </template>
            <p
              v-if="topic.note"
              class="mt-3 text-muted"
            >
              <GuideText :text="topic.note" />
            </p>
          </div>
        </section>
      </div>
    </div>
  </UContainer>
</template>

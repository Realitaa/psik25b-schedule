<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

const route = useRoute()
const { data, loadError, load } = useAdminData()

const links = [
  { label: 'Jadwal', to: '/dashboard', matches: ['/dashboard', '/dashboard/ubah'] },
  { label: 'Blok', to: '/dashboard/blok' },
  { label: 'Mata kuliah dan tugas', to: '/dashboard/matkul' },
  { label: 'Dosen', to: '/dashboard/dosen' },
  { label: 'Hari libur', to: '/dashboard/libur' }
]

function isActive(link: typeof links[number]) {
  const path = route.path.replace(/\/$/, '')
  return link.matches ? link.matches.includes(path) : path.startsWith(link.to)
}

// Di ponsel menunya bisa digeser, jadi yang aktif dibawa ke layar
const nav = useTemplateRef<HTMLElement>('nav')
function showActiveLink() {
  nav.value?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' })
}
watch(() => route.path, showActiveLink, { flush: 'post' })

onMounted(() => {
  showActiveLink()
  load()
})
</script>

<template>
  <UContainer class="flex flex-col gap-x-12 gap-y-8 pt-4 pb-20 lg:flex-row lg:pt-10">
    <nav
      ref="nav"
      aria-label="Kelola"
      class="-mx-4 flex gap-1 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:w-52 lg:shrink-0 lg:flex-col lg:px-0"
    >
      <NuxtLink
        v-for="link in links"
        :key="link.to"
        :to="link.to"
        :aria-current="isActive(link) ? 'page' : undefined"
        :class="[
          'shrink-0 rounded-sm px-3 py-2.5 font-semibold',
          isActive(link) ? 'bg-inverted text-inverted' : 'bg-elevated text-highlighted hover:bg-accented lg:bg-transparent lg:hover:bg-elevated'
        ]"
      >
        {{ link.label }}
      </NuxtLink>
    </nav>

    <div class="min-w-0 flex-1">
      <NuxtPage v-if="data" />
      <div v-else-if="loadError">
        <h1 class="font-display text-3xl font-semibold text-highlighted">
          Data belum bisa dimuat
        </h1>
        <p class="mt-2 text-muted">
          {{ loadError }}
        </p>
        <UButton
          label="Coba lagi"
          size="xl"
          class="mt-5"
          @click="load()"
        />
      </div>
      <p
        v-else
        role="status"
        class="text-muted"
      >
        Memuat data…
      </p>
    </div>
  </UContainer>
</template>

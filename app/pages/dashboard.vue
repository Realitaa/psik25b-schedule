<script setup lang="ts">
definePageMeta({
  middleware: 'auth'
})

const route = useRoute()
const { data, loadError, load } = useAdminData()
const { user } = useUserSession()

interface Link { label: string, to: string, matches?: string[], target?: '_blank' }

const links = computed<Link[]>(() => [
  { label: 'Jadwal', to: '/dashboard', matches: ['/dashboard', '/dashboard/change'] },
  { label: 'Blok', to: '/dashboard/blocks' },
  { label: 'Mata kuliah dan tugas', to: '/dashboard/subjects' },
  { label: 'Transkrip', to: '/dashboard/transcript' },
  { label: 'Dosen', to: '/dashboard/lecturers' },
  { label: 'Hari libur', to: '/dashboard/holidays' },
  ...(user.value?.role === 'superadmin' ? [{ label: 'Admin', to: '/dashboard/admins' }, { label: 'Setelan AI', to: '/dashboard/ai' }] : []),
  { label: 'Akun saya', to: '/dashboard/account' },
  // Tab baru, supaya formulir yang sedang diisi tidak hilang
  { label: 'Panduan', to: '/guide', target: '_blank' }
])

function isActive(link: Link) {
  const path = route.path.replace(/\/$/, '')
  return link.matches ? link.matches.includes(path) : path.startsWith(link.to)
}

// Di ponsel menunya bisa digeser, jadi yang aktif dibawa ke layar
const nav = useTemplateRef<HTMLElement>('nav')
function showActiveLink() {
  nav.value?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' })
}
watch(() => route.path, showActiveLink, { flush: 'post' })

const items = computed(() => links.value.map(link => ({ label: link.label, to: link.to, target: link.target, active: isActive(link) })))
const menus = [
  { orientation: 'horizontal' as const, class: '-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden' },
  { orientation: 'vertical' as const, class: 'hidden lg:block' }
]

onMounted(() => {
  showActiveLink()
  load()
})
</script>

<template>
  <UContainer class="flex flex-col gap-x-12 gap-y-8 pt-4 pb-20 lg:flex-row lg:pt-10">
    <div
      ref="nav"
      class="lg:w-52 lg:shrink-0"
    >
      <UNavigationMenu
        v-for="menu in menus"
        :key="menu.orientation"
        :items="items"
        :orientation="menu.orientation"
        color="neutral"
        aria-label="Kelola"
        :class="menu.class"
        :ui="{
          link: 'text-base font-semibold px-3 py-2.5 data-active:text-inverted data-active:before:bg-inverted',
          list: 'gap-1 max-lg:flex-none',
          item: 'max-lg:shrink-0',
          linkLabel: 'max-lg:overflow-visible'
        }"
      />
    </div>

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

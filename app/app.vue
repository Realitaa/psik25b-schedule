<script setup>
import { id as idLocale } from '@nuxt/ui/locale'

const colorMode = useColorMode()

useHead({
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    { name: 'theme-color', content: () => colorMode.value === 'dark' ? '#12142e' : '#ffffff' }
  ],
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
    { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
  ],
  htmlAttrs: {
    lang: 'id'
  }
})

const { appName, firebase } = useRuntimeConfig().public

const { user, loggedIn, clear } = useUserSession()
const router = useRouter()
const toast = useToast()

const navLinks = [
  { label: 'Jadwal', to: '/#schedule' },
  { label: 'Mata kuliah', to: '/#subjects' },
  { label: 'Tugas dan event', to: '/#tasks' },
  { label: 'Dosen', to: '/#lecturers' },
  ...(isPushConfigured(firebase) ? [{ label: 'Notifikasi', to: '/#notifications' }] : []),
  { label: 'Panduan', to: '/guide' }
]

async function handleLogout() {
  await clear()
  toast.add({
    title: 'Berhasil keluar',
    description: 'Anda telah keluar dari akun.',
    color: 'neutral'
  })
  await router.push('/login')
}
// Di ponsel, tombol selain Kelola masuk ke menu ini supaya nama aplikasi muat
const accountMenu = computed(() => [
  [
    { label: 'Panduan', icon: 'i-lucide-circle-help', to: '/guide' },
    colorMode.value === 'dark'
      ? { label: 'Mode terang', icon: 'i-lucide-sun', onSelect: () => { colorMode.preference = 'light' } }
      : { label: 'Mode gelap', icon: 'i-lucide-moon', onSelect: () => { colorMode.preference = 'dark' } }
  ],
  [{ label: 'Keluar', icon: 'i-lucide-log-out', onSelect: handleLogout }]
])
</script>

<template>
  <UApp :locale="idLocale">
    <NuxtLoadingIndicator color="var(--ui-primary)" />
    <NuxtPwaManifest />
    <PwaOfflineBanner />

    <UHeader
      :toggle="false"
      :ui="{ root: 'border-b-0', left: 'min-w-0', center: 'hidden lg:flex gap-7', right: 'shrink-0' }"
    >
      <template #left>
        <NuxtLink
          to="/"
          class="flex min-w-0 items-center gap-2.5 font-display text-2xl font-bold text-highlighted max-[359px]:text-lg"
        >
          <img
            src="/favicon.svg"
            alt=""
            width="32"
            height="32"
            class="size-8 shrink-0"
          >
          <span class="truncate">{{ appName }}</span>
        </NuxtLink>
      </template>

      <UNavigationMenu
        :items="navLinks"
        variant="link"
        color="neutral"
        :ui="{ link: 'text-base font-semibold text-highlighted' }"
      />

      <template #right>
        <!-- Di layar kecil menu di tengah tidak tampil -->
        <UButton
          to="/guide"
          icon="i-lucide-circle-help"
          aria-label="Panduan"
          color="neutral"
          variant="ghost"
          size="lg"
          :class="['lg:hidden', { 'max-sm:hidden': loggedIn }]"
        />
        <UColorModeButton
          size="lg"
          :class="{ 'max-sm:hidden': loggedIn }"
        />

        <template v-if="loggedIn">
          <UButton
            to="/dashboard"
            label="Kelola"
            color="neutral"
            variant="ghost"
            size="lg"
          />
          <UButton
            label="Keluar"
            icon="i-lucide-log-out"
            color="neutral"
            variant="ghost"
            size="lg"
            :title="user?.name || user?.username"
            class="max-sm:hidden"
            @click="handleLogout"
          />
          <UDropdownMenu
            :items="accountMenu"
            :content="{ align: 'end' }"
            size="xl"
          >
            <UButton
              icon="i-lucide-ellipsis-vertical"
              aria-label="Menu lainnya"
              color="neutral"
              variant="ghost"
              size="lg"
              class="sm:hidden"
            />
          </UDropdownMenu>
        </template>
        <UButton
          v-else
          to="/login"
          label="Masuk"
          color="neutral"
          variant="ghost"
          size="lg"
        />
      </template>
    </UHeader>

    <UMain>
      <NuxtPage />
    </UMain>

    <UFooter>
      <template #left>
        <p class="text-sm text-muted">
          Made with &hearts; by Realitaa
        </p>
      </template>

      <template #right>
        <UButton
          to="https://github.com/Realitaa/classtime"
          target="_blank"
          icon="i-simple-icons-github"
          aria-label="GitHub"
          color="neutral"
          variant="ghost"
        />
      </template>
    </UFooter>

    <!-- Floating PWA update prompt if new version is available -->
    <PwaUpdatePrompt />
  </UApp>
</template>

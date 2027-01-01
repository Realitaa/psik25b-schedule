import { useLocalStorage } from '@vueuse/core'
import type { Messaging } from 'firebase/messaging'
import type { PushTopic } from '#shared/types'
import { ALL_PUSH_TOPICS } from '#shared/utils/push'
import { isPushConfigured, showPushNotification } from '~/utils/push'

/**
 * - unconfigured: situs ini belum dihubungkan ke Firebase
 * - unsupported: browser tidak mendukung notifikasi push
 * - install: iPhone dan iPad, harus dipasang ke layar utama dulu
 * - denied: izin diblokir di browser
 */
export type PushStatus = 'unconfigured' | 'unsupported' | 'install' | 'denied' | 'off' | 'on'

interface PushState {
  /** Firebase Installation ID. Kosong berarti perangkat ini tidak terdaftar. */
  fid: string | null
  topics: PushTopic[]
  syncedAt: number
}

const STORAGE_KEY = 'classtime_push_v1'
const REFRESH_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000
// Di Chrome yang baru dipasang, langganan pertama bisa memakan waktu lebih dari 20 detik
const SETUP_TIMEOUT_MS = 45_000

let messagingPromise: Promise<Messaging> | null = null
let pendingSave: Promise<unknown> = Promise.resolve()
let saveNumber = 0
/** Pilihan terakhir yang pasti tersimpan di server, selama masih ada penyimpanan berjalan */
let savedTopics: PushTopic[] | null = null

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Waktu habis')), SETUP_TIMEOUT_MS))
  ])
}

function detectSupport(): 'ok' | 'install' | 'unsupported' {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'ok'
  // iPadOS mengaku sebagai Mac
  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  return isApple && !window.matchMedia('(display-mode: standalone)').matches ? 'install' : 'unsupported'
}

const readPermission = (): NotificationPermission => 'Notification' in window ? Notification.permission : 'default'

/** Notifikasi push untuk perangkat ini. Pilihannya disimpan di perangkat dan di server. */
export function usePushNotifications() {
  const config = useRuntimeConfig().public.firebase
  const state = useLocalStorage<PushState>(STORAGE_KEY, { fid: null, topics: [...ALL_PUSH_TOPICS], syncedAt: 0 })
  const permission = useState<NotificationPermission>('push-permission', readPermission)
  const busy = useState('push-busy', () => false)

  const status = computed<PushStatus>(() => {
    if (!isPushConfigured(config)) return 'unconfigured'
    const support = detectSupport()
    if (support !== 'ok') return support
    if (permission.value === 'denied') return 'denied'
    return state.value.fid && permission.value === 'granted' ? 'on' : 'off'
  })

  function getMessaging(): Promise<Messaging> {
    messagingPromise ??= (async () => {
      const [{ initializeApp }, firebase] = await Promise.all([import('firebase/app'), import('firebase/messaging')])
      return firebase.getMessaging(initializeApp({ ...config }))
    })().catch((err) => {
      messagingPromise = null
      throw err
    })
    return messagingPromise
  }

  async function requestFid(): Promise<string> {
    const [messaging, { register, onRegistered }, serviceWorkerRegistration] = await Promise.all([
      getMessaging(), import('firebase/messaging'), navigator.serviceWorker.ready
    ])
    let stop = () => {}
    try {
      return await new Promise<string>((resolve, reject) => {
        stop = onRegistered(messaging, resolve)
        register(messaging, { vapidKey: config.vapidKey, serviceWorkerRegistration }).catch(reject)
      })
    } finally {
      stop()
    }
  }

  const saveDevice = (fid: string, topics: PushTopic[]) => $fetch('/api/push/device', { method: 'PUT', body: { fid, topics } })

  async function registerDevice() {
    const previous = state.value.fid
    const fid = await withTimeout(requestFid())
    await saveDevice(fid, state.value.topics)
    state.value = { ...state.value, fid, syncedAt: Date.now() }
    if (previous && previous !== fid) {
      await $fetch('/api/push/unregister', { method: 'POST', body: { fid: previous } }).catch(() => {})
    }
  }

  /** Harus dipanggil langsung dari klik, karena Safari hanya menampilkan permintaan izin saat itu */
  async function enable(): Promise<void> {
    busy.value = true
    try {
      permission.value = await Notification.requestPermission()
      if (permission.value !== 'granted') return
      await registerDevice()
      await listen()
    } finally {
      busy.value = false
    }
  }

  /** Cukup salah satu berhasil: tanpa pendaftaran FCM, server menghapus perangkat ini pada kiriman berikutnya */
  async function disable(): Promise<void> {
    const { fid } = state.value
    if (!fid) return
    busy.value = true
    try {
      await pendingSave
      const results = await Promise.allSettled([
        $fetch('/api/push/unregister', { method: 'POST', body: { fid } }),
        withTimeout((async () => {
          const [messaging, { unregister }] = await Promise.all([getMessaging(), import('firebase/messaging')])
          await unregister(messaging)
        })())
      ])
      const failed = results.filter(result => result.status === 'rejected')
      if (failed.length === results.length) throw failed[0]!.reason
      state.value = { ...state.value, fid: null, syncedAt: 0 }
    } finally {
      busy.value = false
    }
  }

  /** Langsung tampil, lalu disimpan berurutan. Kembali seperti semula bila gagal. */
  function setTopics(topics: PushTopic[]): Promise<void> {
    savedTopics ??= [...state.value.topics]
    const number = ++saveNumber
    state.value = { ...state.value, topics }
    const save = pendingSave.then(async () => {
      if (number !== saveNumber || !state.value.fid) return // ada pilihan yang lebih baru
      try {
        await saveDevice(state.value.fid, topics)
        savedTopics = topics
      } catch (err) {
        if (number === saveNumber) state.value = { ...state.value, topics: savedTopics! }
        throw err
      } finally {
        if (number === saveNumber) savedTopics = null
      }
    })
    pendingSave = save.catch(() => {})
    return save
  }

  /** FCM menyerahkan pesan ke halaman yang sedang terlihat, jadi halaman yang menampilkannya */
  async function listen(): Promise<void> {
    const [messaging, { onMessage }, registration] = await Promise.all([
      getMessaging(), import('firebase/messaging'), navigator.serviceWorker.ready
    ])
    onMessage(messaging, async ({ data }) => {
      await showPushNotification(registration, data)
      await refreshNuxtData('public-schedule-bundle')
    })
  }

  /** Dipanggil sekali saat situs dibuka */
  async function resume(): Promise<void> {
    if (status.value !== 'on') return
    await listen()
    // Browser bisa mencabut langganan kapan saja, dan halaman tidak diberi tahu
    const registration = await navigator.serviceWorker.ready
    const isSubscribed = Boolean(await registration.pushManager.getSubscription())
    if (!isSubscribed || Date.now() - state.value.syncedAt > REFRESH_INTERVAL_MS) await registerDevice()
  }

  return { status, busy, topics: computed(() => state.value.topics), enable, disable, setTopics, resume }
}

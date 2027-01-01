export default defineNuxtPlugin(() => {
  const { resume } = usePushNotifications()

  // Dikirim service worker setelah notifikasi diklik
  navigator.serviceWorker?.addEventListener('message', (event) => {
    if (event.data?.type === 'push-opened') refreshNuxtData('public-schedule-bundle')
  })

  onNuxtReady(() => {
    resume().catch(err => console.warn('Notifikasi belum bisa disegarkan', err))
  })
})

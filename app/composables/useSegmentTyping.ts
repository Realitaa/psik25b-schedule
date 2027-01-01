/**
 * Papan ketik ponsel sering mengirim keydown tanpa nama tombol ("Unidentified"), lalu angkanya
 * lewat beforeinput. Reka UI, dasar UInputDate dan UInputTime, hanya membaca keydown dan membuang
 * beforeinput, jadi angkanya diteruskan di sini sebagai keydown biasa.
 */
export function useSegmentTyping() {
  let unnamedKey = false

  function onKeydownCapture(event: KeyboardEvent) {
    unnamedKey = event.key === 'Unidentified'
  }

  function onBeforeinputCapture(event: InputEvent) {
    if (!unnamedKey || event.isComposing || !event.data) return
    unnamedKey = false
    event.preventDefault()
    for (const key of event.data.replace(/\D/g, '')) {
      // Fokus bisa sudah pindah ke bagian berikutnya setelah angka sebelumnya
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    }
  }

  return { onKeydownCapture, onBeforeinputCapture }
}

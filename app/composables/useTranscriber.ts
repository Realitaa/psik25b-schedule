import type { AsrRequest, AsrResponse } from '~/workers/asr.worker'
import { loadAsrFiles, type AsrLanguage } from '~/utils/asr-models'
import { openAudio } from '~/utils/audio'
import { appendWords } from '~/utils/transcript'

export type TranscriberStep = 'idle' | 'downloading' | 'preparing' | 'transcribing'

/** Mengubah rekaman menjadi teks di perangkat ini. Rekamannya tidak dikirim ke mana pun. */
export function useTranscriber(text: Ref<string>) {
  const step = ref<TranscriberStep>('idle')
  /** 0 sampai 1 */
  const progress = ref(0)
  const download = ref({ received: 0, total: 0 })
  const error = ref('')
  let current: AbortController | null = null

  async function transcribe(file: File, language: AsrLanguage): Promise<boolean> {
    cancel()
    const controller = new AbortController()
    const { signal } = controller
    current = controller
    step.value = 'preparing'
    progress.value = 0
    error.value = ''
    let worker: Worker | undefined

    try {
      const audio = await openAudio(file)
      signal.throwIfAborted()
      const files = await loadAsrFiles(language, signal, (received, total) => {
        if (signal.aborted) return
        step.value = 'downloading'
        download.value = { received, total }
        progress.value = received / total
      })
      signal.throwIfAborted()
      step.value = 'preparing'

      worker = new Worker(new URL('../workers/asr.worker.ts', import.meta.url), { type: 'module' })
      const send = createSender(worker, signal, (words, position) => {
        text.value = appendWords(text.value, words)
        progress.value = audio.duration ? Math.min(1, position / audio.duration) : 0
      })
      await send({ type: 'init', files, language }, Object.values(files))
      text.value = ''
      progress.value = 0
      step.value = 'transcribing'
      for await (const samples of audio.chunks) await send({ type: 'audio', samples }, [samples.buffer])
      await send({ type: 'finish' })
      if (!text.value.trim()) error.value = 'Tidak ada ucapan yang dikenali di rekaman ini.'
      return true
    } catch (err) {
      if (!signal.aborted) {
        console.error('Transkripsi gagal', err)
        error.value = err instanceof Error ? err.message : 'Rekaman belum bisa ditranskrip'
      }
      return false
    } finally {
      worker?.terminate()
      if (current === controller) {
        current = null
        step.value = 'idle'
      }
    }
  }

  function cancel() {
    current?.abort()
  }
  onScopeDispose(cancel)

  return { step, progress, download, error, transcribe, cancel }
}

/** Mengirim satu pesan, lalu menunggu worker selesai, supaya potongan rekaman tidak menumpuk di memori */
function createSender(worker: Worker, signal: AbortSignal, onWords: (words: Array<{ text: string, join?: boolean }>, position: number) => void) {
  return (message: AsrRequest, transfer: Transferable[] = []) => new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    signal.onabort = () => reject(signal.reason)
    worker.onerror = event => reject(new Error(event.message || 'Mesin transkripsi berhenti'))
    worker.onmessage = ({ data }: MessageEvent<AsrResponse>) => {
      if (data.type === 'words') onWords(data.words, data.position)
      else if (data.type === 'error') reject(new Error(data.message))
      else resolve()
    }
    worker.postMessage(message, transfer)
  })
}

import { createResampler } from './resample'

export const ASR_SAMPLE_RATE = 16_000
const CHUNK_SIZE = ASR_SAMPLE_RATE * 5

export interface AudioSource {
  /** Detik */
  duration: number
  /** Mono 16 kHz, per lima detik */
  chunks: AsyncGenerator<Float32Array<ArrayBuffer>>
}

/** Rekaman kuliah bisa berjam-jam, jadi suaranya dibaca sepotong demi sepotong, bukan sekaligus ke memori */
export async function openAudio(file: File): Promise<AudioSource> {
  const { ALL_FORMATS, AudioSampleSink, BlobSource, Input } = await import('mediabunny')
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  try {
    const track = await input.getPrimaryAudioTrack()
    if (track && await track.canDecode()) {
      const sink = new AudioSampleSink(track)
      return { duration: await track.computeDuration(), chunks: inChunks(readSamples(sink.samples())) }
    }
  } catch (err) {
    console.warn('Berkas dibaca dengan cara cadangan', err)
  }
  input.dispose()
  return await decodeWhole(file)
}

interface DecodedSample {
  sampleRate: number
  numberOfChannels: number
  numberOfFrames: number
  copyTo: (destination: Float32Array<ArrayBuffer>, options: { planeIndex: number, format: 'f32-planar' }) => void
  close: () => void
}

async function* readSamples(samples: AsyncIterable<DecodedSample>): AsyncGenerator<Float32Array> {
  let resampler: ReturnType<typeof createResampler> | undefined
  for await (const sample of samples) {
    resampler ??= createResampler(sample.sampleRate, ASR_SAMPLE_RATE)
    const mono = new Float32Array(sample.numberOfFrames)
    const plane = new Float32Array(sample.numberOfFrames)
    for (let channel = 0; channel < sample.numberOfChannels; channel++) {
      sample.copyTo(plane, { planeIndex: channel, format: 'f32-planar' })
      for (let i = 0; i < mono.length; i++) mono[i]! += plane[i]! / sample.numberOfChannels
    }
    sample.close()
    yield resampler.push(mono)
  }
  if (resampler) yield resampler.flush()
}

/** Untuk format yang hanya bisa dibaca browser sekaligus */
async function decodeWhole(file: File): Promise<AudioSource> {
  let audio: AudioBuffer
  try {
    audio = await new OfflineAudioContext(1, 1, ASR_SAMPLE_RATE).decodeAudioData(await file.arrayBuffer())
  } catch {
    throw new Error('Berkas ini tidak berisi suara yang bisa dibaca browser')
  }
  const mono = new Float32Array(audio.length)
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const plane = audio.getChannelData(channel)
    for (let i = 0; i < mono.length; i++) mono[i]! += plane[i]! / audio.numberOfChannels
  }
  return { duration: audio.duration, chunks: inChunks([mono]) }
}

async function* inChunks(parts: AsyncIterable<Float32Array> | Float32Array[]): AsyncGenerator<Float32Array<ArrayBuffer>> {
  let chunk = new Float32Array(CHUNK_SIZE)
  let filled = 0
  for await (const part of parts) {
    for (let offset = 0; offset < part.length;) {
      const taken = part.subarray(offset, offset + CHUNK_SIZE - filled)
      chunk.set(taken, filled)
      filled += taken.length
      offset += taken.length
      if (filled < CHUNK_SIZE) continue
      yield chunk
      chunk = new Float32Array(CHUNK_SIZE)
      filled = 0
    }
  }
  if (filled) yield chunk.slice(0, filled)
}

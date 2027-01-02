import { z } from 'zod'

export const MAX_TRANSCRIPT_LENGTH = 200_000

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

/** http hanya untuk layanan di komputer sendiri, karena kunci API ikut terkirim */
export const aiSettingsSchema = z.object({
  baseUrl: z.string('Alamat API wajib diisi').trim()
    .transform(url => url.replace(/\/+$/, '').replace(/\/chat\/completions$/, ''))
    .pipe(z.url({ protocol: /^https?$/, error: 'Alamat API harus lengkap, misalnya https://api.openai.com/v1' }))
    .refine(url => url.startsWith('https:') || LOCAL_HOSTS.includes(new URL(url).hostname), 'Alamat API harus memakai https'),
  model: z.string('Nama model wajib diisi').trim().min(1, 'Nama model wajib diisi').max(200, 'Nama model terlalu panjang'),
  apiKey: z.string().trim().max(1000, 'Kunci API terlalu panjang').optional()
})

export const transcriptSchema = z.object({
  subjectId: z.number('Mata kuliah wajib dipilih').int(),
  transcript: z.string('Transkrip wajib diisi').trim().min(1, 'Transkrip wajib diisi')
    .max(MAX_TRANSCRIPT_LENGTH, `Transkrip maksimal ${MAX_TRANSCRIPT_LENGTH.toLocaleString('id-ID')} karakter`)
})

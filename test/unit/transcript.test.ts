import { describe, expect, it } from 'vitest'
import { createResampler } from '../../app/utils/resample'
import { textToHtml } from '../../app/utils/tiptap'
import { appendWords } from '../../app/utils/transcript'

const sine = (frequency: number, rate: number, seconds = 1) => Float32Array.from({ length: rate * seconds }, (_, i) => Math.sin(2 * Math.PI * frequency * i / rate))
const join = (parts: Float32Array[]) => Float32Array.from(parts.flatMap(part => [...part]))
const rms = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length)

describe('createResampler', () => {
  const run = (input: Float32Array, rate: number, size: number) => {
    const resampler = createResampler(rate, 16_000)
    const parts = []
    for (let i = 0; i < input.length; i += size) parts.push(resampler.push(input.subarray(i, i + size)))
    return join([...parts, resampler.flush()])
  }

  it.each([48_000, 44_100, 22_050, 8_000])('keeps a 440 Hz tone from %i Hz', (rate) => {
    const output = run(sine(440, rate), rate, 1024)
    expect(Math.abs(output.length - 16_000)).toBeLessThan(5)
    const expected = sine(440, 16_000)
    const worst = Math.max(...output.slice(200, 15_800).map((x, i) => Math.abs(x - expected[i + 200]!)))
    expect(worst).toBeLessThan(0.02)
  })

  it('removes tones too high for 16 kHz', () => {
    expect(rms(run(sine(12_000, 48_000), 48_000, 1024).slice(200, 15_800))).toBeLessThan(0.01)
  })

  it('gives the same result for any piece size', () => {
    const input = sine(300, 44_100)
    expect(run(input, 44_100, 7)).toEqual(run(input, 44_100, 5000))
  })
})

describe('appendWords', () => {
  it('puts spaces between words, but not before joined ones or after line breaks', () => {
    const text = appendWords('Halo', [{ text: 'semua.' }, { text: '\n\n' }, { text: 'Kumpul' }, { text: 'kan', join: true }])
    expect(text).toBe('Halo semua.\n\nKumpulkan')
  })
})

describe('textToHtml', () => {
  it('makes paragraphs and shows HTML as plain text', () => {
    expect(textToHtml('Satu\ndua\n\n<script>alert(1)</script>\n')).toBe('<p>Satu<br>dua</p><p>&lt;script&gt;alert(1)&lt;/script&gt;</p>')
    expect(textToHtml('  ')).toBe('')
  })
})

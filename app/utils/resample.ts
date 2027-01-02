const ZERO_CROSSINGS = 16

const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a

/**
 * Mengubah laju sampel audio mono sepotong demi sepotong, dengan penyaring supaya nada tinggi
 * tidak berubah menjadi derau. Hasilnya sama walaupun potongannya berbeda-beda ukurannya.
 */
export function createResampler(fromRate: number, toRate: number) {
  const divisor = gcd(fromRate, toRate)
  const step = fromRate / divisor // maju sebanyak ini per `phases` sampel hasil
  const phases = toRate / divisor
  const cutoff = Math.min(1, toRate / fromRate)
  const half = Math.ceil(ZERO_CROSSINGS / cutoff)
  const kernels = new Map<number, Float32Array>()

  function getKernel(phase: number): Float32Array {
    const cached = kernels.get(phase)
    if (cached) return cached
    const kernel = new Float32Array(half * 2)
    let sum = 0
    for (let i = 0; i < kernel.length; i++) {
      const distance = i - half + 1 - phase / phases
      const x = Math.PI * distance * cutoff
      const window = Math.abs(distance) < half ? 0.5 + 0.5 * Math.cos(Math.PI * distance / half) : 0
      kernel[i] = (x === 0 ? 1 : Math.sin(x) / x) * window
      sum += kernel[i]!
    }
    for (let i = 0; i < kernel.length; i++) kernel[i]! /= sum
    kernels.set(phase, kernel)
    return kernel
  }

  let buffer = new Float32Array(half - 1) // hening sebelum sampel pertama
  let position = half - 1 // letak sampel hasil berikutnya di `buffer`
  let phase = 0

  function push(input: Float32Array): Float32Array {
    if (fromRate === toRate) return input
    const joined = new Float32Array(buffer.length + input.length)
    joined.set(buffer)
    joined.set(input, buffer.length)

    const output = new Float32Array(Math.ceil(Math.max(0, joined.length - position) * toRate / fromRate) + 1)
    let count = 0
    while (position + half < joined.length) {
      const kernel = getKernel(phase)
      const start = position - half + 1
      let value = 0
      for (let i = 0; i < kernel.length; i++) value += joined[start + i]! * kernel[i]!
      output[count++] = value
      phase += step
      position += Math.floor(phase / phases)
      phase %= phases
    }

    const keepFrom = Math.max(0, position - half + 1)
    buffer = joined.slice(keepFrom)
    position -= keepFrom
    return output.slice(0, count)
  }

  return { push, flush: () => fromRate === toRate ? new Float32Array(0) : push(new Float32Array(half)) }
}

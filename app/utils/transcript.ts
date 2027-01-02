/** Spasi di antara kata, kecuali kata yang harus menempel dan sesudah ganti baris */
export function appendWords(text: string, words: Array<{ text: string, join?: boolean }>): string {
  for (const word of words) {
    const isBreak = !word.text.trim()
    text += (isBreak || word.join || !text || text.endsWith('\n') ? '' : ' ') + word.text
  }
  return text
}

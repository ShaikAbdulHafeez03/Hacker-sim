/**
 * Cryptanalysis helpers. These power the in-game analysis tools, which is the
 * point: the player is not guessing, they are running the same statistics a
 * real analyst runs.
 */

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** Letter frequencies of English text, in percent. */
export const ENGLISH_FREQ: Record<string, number> = {
  A: 8.167, B: 1.492, C: 2.782, D: 4.253, E: 12.702, F: 2.228, G: 2.015,
  H: 6.094, I: 6.966, J: 0.153, K: 0.772, L: 4.025, M: 2.406, N: 6.749,
  O: 7.507, P: 1.929, Q: 0.095, R: 5.987, S: 6.327, T: 9.056, U: 2.758,
  V: 0.978, W: 2.360, X: 0.150, Y: 1.974, Z: 0.074,
}

export function lettersOnly(text: string): string {
  return text.toUpperCase().replace(/[^A-Z]/g, '')
}

export interface FrequencyEntry {
  letter: string
  count: number
  percent: number
  expected: number
}

export function letterFrequency(text: string): FrequencyEntry[] {
  const clean = lettersOnly(text)
  const counts = new Map<string, number>()
  for (const ch of clean) counts.set(ch, (counts.get(ch) ?? 0) + 1)
  return A.split('').map((letter) => {
    const count = counts.get(letter) ?? 0
    return {
      letter,
      count,
      percent: clean.length ? (count / clean.length) * 100 : 0,
      expected: ENGLISH_FREQ[letter],
    }
  })
}

/** Chi-squared distance from English. Lower is more English-like. */
export function chiSquared(text: string): number {
  const clean = lettersOnly(text)
  if (!clean.length) return Infinity
  const counts = new Map<string, number>()
  for (const ch of clean) counts.set(ch, (counts.get(ch) ?? 0) + 1)
  let total = 0
  for (const letter of A) {
    const observed = counts.get(letter) ?? 0
    const expected = (ENGLISH_FREQ[letter] / 100) * clean.length
    total += ((observed - expected) ** 2) / expected
  }
  return total
}

export interface ShiftCandidate {
  shift: number
  score: number
  preview: string
}

/** Ranks all 26 Caesar shifts by how English the result looks. */
export function rankCaesarShifts(ciphertext: string, decoder: (t: string, s: number) => string): ShiftCandidate[] {
  return Array.from({ length: 26 }, (_, shift) => {
    const preview = decoder(ciphertext, -shift)
    return { shift, score: chiSquared(preview), preview }
  }).sort((a, b) => a.score - b.score)
}

/**
 * Index of coincidence: probability that two random letters match. English
 * sits near 0.067, uniform random near 0.038. A polyalphabetic cipher pushes
 * the value down; splitting by the right key length pushes it back up.
 */
export function indexOfCoincidence(text: string): number {
  const clean = lettersOnly(text)
  const n = clean.length
  if (n < 2) return 0
  const counts = new Map<string, number>()
  for (const ch of clean) counts.set(ch, (counts.get(ch) ?? 0) + 1)
  let sum = 0
  for (const count of counts.values()) sum += count * (count - 1)
  return sum / (n * (n - 1))
}

/** Splits text into `length` columns, one per key position. */
export function columns(text: string, length: number): string[] {
  const clean = lettersOnly(text)
  const out: string[] = Array.from({ length }, () => '')
  for (let i = 0; i < clean.length; i++) out[i % length] += clean[i]
  return out
}

export interface KeyLengthCandidate {
  length: number
  averageIoC: number
}

export function estimateKeyLength(ciphertext: string, maxLength = 12): KeyLengthCandidate[] {
  const out: KeyLengthCandidate[] = []
  for (let length = 1; length <= maxLength; length++) {
    const cols = columns(ciphertext, length)
    const avg = cols.reduce((acc, c) => acc + indexOfCoincidence(c), 0) / cols.length
    out.push({ length, averageIoC: avg })
  }
  return out.sort((a, b) => b.averageIoC - a.averageIoC)
}

/** Recovers the most likely Vigenere key for an assumed key length. */
export function guessVigenereKey(ciphertext: string, keyLength: number): string {
  return columns(ciphertext, keyLength)
    .map((col) => {
      let bestShift = 0
      let bestScore = Infinity
      for (let shift = 0; shift < 26; shift++) {
        const decoded = col
          .split('')
          .map((ch) => A[(((ch.charCodeAt(0) - 65 - shift) % 26) + 26) % 26])
          .join('')
        const score = chiSquared(decoded)
        if (score < bestScore) {
          bestScore = score
          bestShift = shift
        }
      }
      return A[bestShift]
    })
    .join('')
}

export interface RepeatedSequence {
  sequence: string
  positions: number[]
  gaps: number[]
}

/**
 * Kasiski examination: repeated trigrams in Vigenere ciphertext tend to sit a
 * multiple of the key length apart.
 */
export function kasiskiExamination(ciphertext: string, sequenceLength = 3): RepeatedSequence[] {
  const clean = lettersOnly(ciphertext)
  const seen = new Map<string, number[]>()
  for (let i = 0; i + sequenceLength <= clean.length; i++) {
    const seq = clean.slice(i, i + sequenceLength)
    const list = seen.get(seq) ?? []
    list.push(i)
    seen.set(seq, list)
  }
  return Array.from(seen.entries())
    .filter(([, positions]) => positions.length > 1)
    .map(([sequence, positions]) => ({
      sequence,
      positions,
      gaps: positions.slice(1).map((p, i) => p - positions[i]),
    }))
    .sort((a, b) => b.positions.length - a.positions.length)
    .slice(0, 12)
}

/** Score for "does this look like readable English?" — used in XOR cribbing. */
export function englishScore(text: string): number {
  let score = 0
  for (const ch of text) {
    const code = ch.charCodeAt(0)
    if (/[a-zA-Z ]/.test(ch)) score += 3
    else if (/[0-9]/.test(ch)) score += 1
    else if (code < 32 || code > 126) score -= 5
    else score -= 1
  }
  return score / Math.max(1, text.length)
}

/**
 * Classical ciphers and encodings.
 *
 * These are the real algorithms, not lookalikes: anything the player decodes
 * in-game can be decoded with the same steps in CyberChef or a Python REPL.
 */

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/* ------------------------------------------------------------------ bytes */

export function textToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

export function bytesToText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes)
}

export function bytesToHex(bytes: Uint8Array, separator = ''): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(separator)
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '')
  const out = new Uint8Array(Math.floor(clean.length / 2))
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64.replace(/\s+/g, ''))
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

export function toBase64(text: string): string {
  return bytesToBase64(textToBytes(text))
}

export function fromBase64(b64: string): string {
  return bytesToText(base64ToBytes(b64))
}

export function toHex(text: string, separator = ' '): string {
  return bytesToHex(textToBytes(text), separator)
}

export function fromHex(hex: string): string {
  return bytesToText(hexToBytes(hex))
}

export function toBinary(text: string, separator = ' '): string {
  return Array.from(textToBytes(text))
    .map((b) => b.toString(2).padStart(8, '0'))
    .join(separator)
}

export function fromBinary(bits: string): string {
  const clean = bits.replace(/[^01]/g, '')
  const bytes = new Uint8Array(Math.floor(clean.length / 8))
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(clean.slice(i * 8, i * 8 + 8), 2)
  }
  return bytesToText(bytes)
}

/* --------------------------------------------------------------- monoalpha */

/** Caesar / ROT-n. Non-letters pass through untouched. */
export function caesar(text: string, shift: number): string {
  const s = ((shift % 26) + 26) % 26
  return text.replace(/[a-z]/gi, (ch) => {
    const isUpper = ch <= 'Z'
    const base = isUpper ? 65 : 97
    const code = ((ch.charCodeAt(0) - base + s) % 26) + base
    return String.fromCharCode(code)
  })
}

export const rot13 = (text: string) => caesar(text, 13)

/** Atbash: A<->Z, B<->Y ... a keyless substitution used by the Hebrew scribes. */
export function atbash(text: string): string {
  return text.replace(/[a-z]/gi, (ch) => {
    const isUpper = ch <= 'Z'
    const base = isUpper ? 65 : 97
    return String.fromCharCode(base + 25 - (ch.charCodeAt(0) - base))
  })
}

/** Arbitrary monoalphabetic substitution given a 26-letter cipher alphabet. */
export function substitute(text: string, cipherAlphabet: string): string {
  const map = new Map<string, string>()
  for (let i = 0; i < 26; i++) {
    map.set(A[i], cipherAlphabet[i].toUpperCase())
    map.set(A[i].toLowerCase(), cipherAlphabet[i].toLowerCase())
  }
  return text.replace(/[a-z]/gi, (ch) => map.get(ch) ?? ch)
}

/* --------------------------------------------------------------- polyalpha */

function vigenere(text: string, key: string, direction: 1 | -1): string {
  const k = key.toUpperCase().replace(/[^A-Z]/g, '')
  if (!k) return text
  let ki = 0
  return text.replace(/[a-z]/gi, (ch) => {
    const isUpper = ch <= 'Z'
    const base = isUpper ? 65 : 97
    const shift = (k.charCodeAt(ki % k.length) - 65) * direction
    ki++
    const code = (((ch.charCodeAt(0) - base + shift) % 26) + 26) % 26
    return String.fromCharCode(base + code)
  })
}

export const vigenereEncrypt = (text: string, key: string) => vigenere(text, key, 1)
export const vigenereDecrypt = (text: string, key: string) => vigenere(text, key, -1)

/* --------------------------------------------------------------------- xor */

export function xorBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(Math.min(a.length, b.length))
  for (let i = 0; i < out.length; i++) out[i] = a[i] ^ b[i]
  return out
}

/** Repeating-key XOR: the whole basis of stream ciphers, and of their misuse. */
export function xorRepeatingKey(data: Uint8Array, key: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i++) out[i] = data[i] ^ key[i % key.length]
  return out
}

export function xorWithKeyString(text: string, key: string): Uint8Array {
  return xorRepeatingKey(textToBytes(text), textToBytes(key))
}

/* ------------------------------------------------------------ transposition */

export function railFenceEncrypt(text: string, rails: number): string {
  if (rails < 2) return text
  const rows: string[][] = Array.from({ length: rails }, () => [])
  let rail = 0
  let dir = 1
  for (const ch of text) {
    rows[rail].push(ch)
    if (rail === 0) dir = 1
    else if (rail === rails - 1) dir = -1
    rail += dir
  }
  return rows.map((r) => r.join('')).join('')
}

export function railFenceDecrypt(text: string, rails: number): string {
  if (rails < 2) return text
  const pattern: number[] = []
  let rail = 0
  let dir = 1
  for (let i = 0; i < text.length; i++) {
    pattern.push(rail)
    if (rail === 0) dir = 1
    else if (rail === rails - 1) dir = -1
    rail += dir
  }
  const counts = Array.from({ length: rails }, (_, r) => pattern.filter((p) => p === r).length)
  const chunks: string[] = []
  let cursor = 0
  for (const c of counts) {
    chunks.push(text.slice(cursor, cursor + c))
    cursor += c
  }
  const cursors = new Array(rails).fill(0)
  return pattern.map((r) => chunks[r][cursors[r]++]).join('')
}

/* ------------------------------------------------------------------- morse */

const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.',
  H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.',
  O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-',
  V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
}
const MORSE_REVERSE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE).map(([k, v]) => [v, k]),
)

export function toMorse(text: string): string {
  return text
    .toUpperCase()
    .split('')
    .map((ch) => (ch === ' ' ? '/' : (MORSE[ch] ?? '')))
    .filter(Boolean)
    .join(' ')
}

export function fromMorse(morse: string): string {
  return morse
    .trim()
    .split(/\s+/)
    .map((token) => (token === '/' ? ' ' : (MORSE_REVERSE[token] ?? '')))
    .join('')
}

/* ------------------------------------------------------------------ base32 */

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function toBase32(text: string): string {
  const bytes = textToBytes(text)
  let bits = ''
  for (const b of bytes) bits += b.toString(2).padStart(8, '0')
  let out = ''
  for (let i = 0; i < bits.length; i += 5) {
    const chunk = bits.slice(i, i + 5).padEnd(5, '0')
    out += B32[parseInt(chunk, 2)]
  }
  while (out.length % 8 !== 0) out += '='
  return out
}

export function fromBase32(b32: string): string {
  const clean = b32.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '')
  let bits = ''
  for (const ch of clean) {
    const idx = B32.indexOf(ch)
    if (idx < 0) continue
    bits += idx.toString(2).padStart(5, '0')
  }
  const bytes: number[] = []
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2))
  }
  return bytesToText(new Uint8Array(bytes))
}

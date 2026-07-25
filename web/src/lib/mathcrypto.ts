/**
 * Number-theory backbone for the public-key levels: RSA and Diffie-Hellman on
 * deliberately small parameters, so the player can factor by hand and see
 * exactly why the real thing needs 2048-bit numbers.
 */

export function modPow(base: bigint, exponent: bigint, modulus: bigint): bigint {
  if (modulus === 1n) return 0n
  let result = 1n
  let b = ((base % modulus) + modulus) % modulus
  let e = exponent
  while (e > 0n) {
    if (e & 1n) result = (result * b) % modulus
    b = (b * b) % modulus
    e >>= 1n
  }
  return result
}

export interface ExtendedGcd {
  gcd: bigint
  x: bigint
  y: bigint
}

/** Extended Euclid: returns g = gcd(a,b) and x,y with a*x + b*y = g. */
export function extendedGcd(a: bigint, b: bigint): ExtendedGcd {
  if (b === 0n) return { gcd: a, x: 1n, y: 0n }
  const { gcd, x, y } = extendedGcd(b, a % b)
  return { gcd, x: y, y: x - (a / b) * y }
}

export function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a
  let y = b < 0n ? -b : b
  while (y) [x, y] = [y, x % y]
  return x
}

/** Multiplicative inverse of a mod m, or null when gcd(a,m) !== 1. */
export function modInverse(a: bigint, m: bigint): bigint | null {
  const { gcd: g, x } = extendedGcd(((a % m) + m) % m, m)
  if (g !== 1n) return null
  return ((x % m) + m) % m
}

export function isPrime(n: bigint): boolean {
  if (n < 2n) return false
  for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    if (n === p) return true
    if (n % p === 0n) return false
  }
  // Miller-Rabin with deterministic witnesses for 64-bit range.
  let d = n - 1n
  let r = 0n
  while (d % 2n === 0n) {
    d /= 2n
    r++
  }
  for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) {
    let x = modPow(a, d, n)
    if (x === 1n || x === n - 1n) continue
    let composite = true
    for (let i = 1n; i < r; i++) {
      x = (x * x) % n
      if (x === n - 1n) {
        composite = false
        break
      }
    }
    if (composite) return false
  }
  return true
}

export function primesBetween(low: number, high: number): number[] {
  const out: number[] = []
  for (let n = Math.max(2, low); n <= high; n++) {
    if (isPrime(BigInt(n))) out.push(n)
  }
  return out
}

/** Trial-division factoring. Fast for the toy moduli used in the game. */
export function factorSemiprime(n: bigint): [bigint, bigint] | null {
  if (n < 4n) return null
  for (let i = 2n; i * i <= n; i++) {
    if (n % i === 0n) return [i, n / i]
  }
  return null
}

export interface RsaKey {
  p: bigint
  q: bigint
  n: bigint
  phi: bigint
  e: bigint
  d: bigint
}

export function rsaKeyFromPrimes(p: bigint, q: bigint, e: bigint): RsaKey | null {
  const n = p * q
  const phi = (p - 1n) * (q - 1n)
  const d = modInverse(e, phi)
  if (d === null) return null
  return { p, q, n, phi, e, d }
}

export const rsaEncryptNumber = (m: bigint, e: bigint, n: bigint) => modPow(m, e, n)
export const rsaDecryptNumber = (c: bigint, d: bigint, n: bigint) => modPow(c, d, n)

/**
 * Character-per-block encoding: A=1 .. Z=26, space=27. Keeps every block far
 * below the modulus so the player can decrypt one number at a time by hand.
 */
export function textToBlocks(text: string): bigint[] {
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      if (ch === ' ') return 27n
      const code = ch.charCodeAt(0) - 64
      return code >= 1 && code <= 26 ? BigInt(code) : 0n
    })
    .filter((v) => v !== 0n)
}

export function blocksToText(blocks: bigint[]): string {
  return blocks
    .map((b) => (b === 27n ? ' ' : String.fromCharCode(Number(b) + 64)))
    .join('')
}

/* ------------------------------------------------------- diffie-hellman */

export interface DiffieHellmanTrace {
  p: bigint
  g: bigint
  privateA: bigint
  privateB: bigint
  publicA: bigint
  publicB: bigint
  shared: bigint
}

export function diffieHellman(
  p: bigint,
  g: bigint,
  privateA: bigint,
  privateB: bigint,
): DiffieHellmanTrace {
  const publicA = modPow(g, privateA, p)
  const publicB = modPow(g, privateB, p)
  const shared = modPow(publicB, privateA, p)
  return { p, g, privateA, privateB, publicA, publicB, shared }
}

/** Brute-force discrete log — the attack that only works because p is tiny. */
export function discreteLog(g: bigint, target: bigint, p: bigint): bigint | null {
  let value = 1n
  for (let x = 0n; x < p; x++) {
    if (value === target % p) return x
    value = (value * g) % p
  }
  return null
}

/** Smallest generator of the multiplicative group mod prime p. */
export function findPrimitiveRoot(p: bigint): bigint {
  const phi = p - 1n
  const factors: bigint[] = []
  let n = phi
  for (let f = 2n; f * f <= n; f++) {
    if (n % f === 0n) {
      factors.push(f)
      while (n % f === 0n) n /= f
    }
  }
  if (n > 1n) factors.push(n)

  for (let g = 2n; g < p; g++) {
    if (factors.every((f) => modPow(g, phi / f, p) !== 1n)) return g
  }
  return 2n
}

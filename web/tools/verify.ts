/**
 * Solvability harness. Temporary build-time check, not shipped.
 *
 * Confirms two things across many seeds: that the primitives match published
 * test vectors, and that every generated puzzle is actually solvable by the
 * method the level teaches.
 */

import {
  caesar,
  fromBase32,
  fromBase64,
  fromHex,
  textToBytes,
  toBase32,
  toBase64,
  toHex,
  vigenereDecrypt,
  vigenereEncrypt,
  xorRepeatingKey,
} from '../src/lib/ciphers'
import { md5, sha256 } from '../src/lib/hash'
import { estimateKeyLength, guessVigenereKey } from '../src/lib/textanalysis'
import { blocksToText, discreteLog, factorSemiprime, modInverse, modPow } from '../src/lib/mathcrypto'
import { findPureNashEquilibria, nimSum, optimalNimMove } from '../src/lib/gametheory'

import { buildPuzzle as build01 } from '../src/levels/level01-caesar'
import {
  buildPuzzle as build02,
  buildSamples,
  fingerprint,
} from '../src/levels/level02-encoding'
import { buildPuzzle as build03 } from '../src/levels/level03-xor'
import { buildPuzzle as build05 } from '../src/levels/level05-vigenere'
import { CIRCUITS, evaluate } from '../src/levels/level07-logic'
import { buildPuzzle as build08 } from '../src/levels/level08-rsa'
import { buildPuzzle as build09 } from '../src/levels/level09-bomb'
import { buildPuzzle as build10 } from '../src/levels/level10-nexus'
import { buildPuzzle as build11 } from '../src/levels/level11-artifact'
import { ROUNDS as BOSS_ROUNDS } from '../src/levels/level12-injection'
import { LEVELS } from '../src/engine/registry'
import { BEATS, SPEAKERS, actForIndex } from '../src/story/script'

let failures = 0
let checks = 0

function check(label: string, condition: boolean, detail = '') {
  checks++
  if (!condition) {
    failures++
    console.error(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

function section(name: string) {
  console.log(`\n▸ ${name}`)
}

/* ------------------------------------------------- primitives vs vectors */

section('hash test vectors')
check('sha256("")', sha256('') === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', sha256(''))
check('sha256("abc")', sha256('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', sha256('abc'))
check(
  'sha256(fox)',
  sha256('The quick brown fox jumps over the lazy dog') ===
    'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592',
)
check(
  'sha256(448-bit boundary)',
  sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq') ===
    '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
)
check('md5("")', md5('') === 'd41d8cd98f00b204e9800998ecf8427e', md5(''))
check('md5("abc")', md5('abc') === '900150983cd24fb0d6963f7d28e17f72', md5('abc'))
check(
  'md5(fox)',
  md5('The quick brown fox jumps over the lazy dog') === '9e107d9d372bb6826bd81d3542a419d6',
)

section('encoding round-trips')
const sample = 'NEXUS PROTOCOL 0123 test!'
check('base64', fromBase64(toBase64(sample)) === sample)
check('base32', fromBase32(toBase32(sample)) === sample)
check('hex', fromHex(toHex(sample)) === sample)
check('caesar', caesar(caesar(sample, 7), -7) === sample)
check('vigenere', vigenereDecrypt(vigenereEncrypt(sample, 'CIPHER'), 'CIPHER') === sample)

/* --------------------------------------------------------- level puzzles */

const SEEDS = Array.from({ length: 300 }, (_, i) => (i * 2654435761) >>> 0)

section('L02 — layered encoding unwraps to the code')
for (const seed of SEEDS) {
  const p = build02(seed)
  const decoded = fromBase32(fromBase64(fromHex(p.payload)))
  check(`L02 seed ${seed}`, decoded === p.plaintext && decoded.includes(p.code), decoded)
}

section('L02 — sorting drill samples are unambiguous')
for (const seed of SEEDS) {
  const samples = buildSamples(seed)
  check(`L02 seed ${seed} eight samples`, samples.length === 8, `${samples.length}`)
  const present = new Set(samples.map((s) => s.format))
  check(`L02 seed ${seed} all five formats`, present.size === 5, [...present].join(','))
  for (const sample of samples) {
    // The card must be answerable from its character set alone.
    check(
      `L02 seed ${seed} ${sample.format} unambiguous`,
      fingerprint(sample.text).name === sample.format,
      `"${sample.text.slice(0, 24)}" reads as ${fingerprint(sample.text).name}`,
    )
  }
}

section('L01 — every code letter is reachable on the carrier')
for (const seed of SEEDS) {
  const p = build01(seed)
  const pool = new Set(p.ciphertext.replace(/[^A-Z]/g, '').split(''))
  for (const letter of p.code) {
    const glyph = caesar(letter, p.shift)
    check(`L01 seed ${seed} glyph ${glyph} on wire`, pool.has(glyph), `for plain ${letter}`)
    check(`L01 seed ${seed} glyph decodes`, caesar(glyph, -p.shift) === letter)
  }
  check(`L01 seed ${seed} shift non-trivial`, p.shift >= 3 && p.shift <= 24)
}

section('L03 — known-plaintext recovers the key')
for (const seed of SEEDS) {
  const p = build03(seed)
  const header = 'BEGIN TRANSMISSION '
  const leak = xorRepeatingKey(p.cipher1.slice(0, header.length), textToBytes(header))
  const recovered = Array.from(leak)
    .map((b) => String.fromCharCode(b))
    .join('')
  check(`L03 seed ${seed} key repeats`, recovered.startsWith(p.key), recovered)

  const decoded = Array.from(xorRepeatingKey(p.cipher2, textToBytes(p.key)))
    .map((b) => String.fromCharCode(b))
    .join('')
  check(`L03 seed ${seed} msg2 decrypts`, decoded === p.plain2 && decoded.includes(p.code))
}

section('L05 — statistics recover the vigenere key')
for (const seed of SEEDS.slice(0, 120)) {
  const p = build05(seed)
  const best = estimateKeyLength(p.ciphertext, 12)[0].length
  const guessed = guessVigenereKey(p.ciphertext, p.key.length)
  check(
    `L05 seed ${seed} key length`,
    best === p.key.length || best % p.key.length === 0,
    `estimated ${best}, actual ${p.key.length}`,
  )
  check(`L05 seed ${seed} key recovery`, guessed === p.key, `guessed ${guessed}, actual ${p.key}`)
  check(`L05 seed ${seed} decrypts`, vigenereDecrypt(p.ciphertext, p.key) === p.plaintext)
}

section('L07 — every circuit is solvable within the signal budget')
for (const circuit of CIRCUITS) {
  const n = circuit.inputs.length
  let solutions = 0
  for (let mask = 0; mask < 1 << n; mask++) {
    const state: Record<string, boolean> = {}
    let high = 0
    circuit.inputs.forEach((input, i) => {
      const on = Boolean(mask & (1 << i))
      state[input] = on
      if (on) high++
    })
    if (high <= circuit.maxHigh && evaluate(circuit, state)[circuit.output]) solutions++
  }
  check(`L07 ${circuit.description}`, solutions > 0, `${solutions} solutions within budget`)
}

section('L08 — RSA keys are valid and decrypt correctly')
for (const seed of SEEDS) {
  const p = build08(seed)
  check(`L08 seed ${seed} n = p·q`, p.p * p.q === p.n)
  check(`L08 seed ${seed} d valid`, (p.e * p.d) % p.phi === 1n)
  check(`L08 seed ${seed} factorable`, factorSemiprime(p.n) !== null)
  const recoveredD = modInverse(p.e, p.phi)
  check(`L08 seed ${seed} d derivable`, recoveredD === p.d)
  const plain = p.cipher.map((c) => modPow(c, p.d, p.n))
  check(`L08 seed ${seed} decrypts`, blocksToText(plain) === p.code, blocksToText(plain))
  check(`L08 seed ${seed} blocks < n`, p.cipher.every((c) => c < p.n))
}

section('L09 — bomb modules are well formed')
for (const seed of SEEDS) {
  const p = build09(seed)
  check(`L09 seed ${seed} wire index`, p.correctWire >= 0 && p.correctWire < p.wires.length)
  check(`L09 seed ${seed} checksum`, p.checksum === sha256(p.serial).slice(0, 4).toUpperCase())
  check(`L09 seed ${seed} cipher lock`, caesar(p.lockCipher, -p.lockShift) === p.lockWord)
  check(`L09 seed ${seed} unique nash`, findPureNashEquilibria(p.matrix).length === 1)
  check(`L09 seed ${seed} serial length`, p.serial.length === 6)
}

section('L10 — handshake, nim and kill code')
for (const seed of SEEDS.slice(0, 150)) {
  const p = build10(seed)
  check(`L10 seed ${seed} DH agrees`, modPow(p.publicA, p.privateB, p.p) === p.shared)
  const recoveredA = discreteLog(p.g, p.publicA, p.p)
  check(`L10 seed ${seed} dlog solvable`, recoveredA !== null)
  if (recoveredA !== null) {
    check(`L10 seed ${seed} dlog usable`, modPow(p.publicB, recoveredA, p.p) === p.shared)
  }
  check(`L10 seed ${seed} nim winnable`, nimSum(p.piles) !== 0, `piles ${p.piles.join(',')}`)
  check(`L10 seed ${seed} nim move exists`, optimalNimMove(p.piles) !== null)

  const secret = Number(p.shared)
  const decoded = p.cipherBytes
    .map((b, i) => String.fromCharCode(b ^ ((secret * (i + 1)) % 256)))
    .join('')
  check(`L10 seed ${seed} kill code`, decoded === p.phrase, decoded)
}

section('L10 — nim is actually winnable against perfect play')
for (const seed of SEEDS.slice(0, 40)) {
  const p = build10(seed)
  // Player moves first and always zeroes the nim-sum; AI plays optimally.
  let piles = [...p.piles]
  let playerTookLast = false
  for (let turn = 0; turn < 200; turn++) {
    const move = optimalNimMove(piles)
    if (!move) break
    piles[move.pile] -= move.take
    if (piles.every((x) => x === 0)) {
      playerTookLast = true
      break
    }
    const ai = optimalNimMove(piles)
    if (!ai) {
      // AI is in a lost position and must stall; take one token.
      const idx = piles.findIndex((x) => x > 0)
      piles[idx] -= 1
    } else {
      piles[ai.pile] -= ai.take
    }
    if (piles.every((x) => x === 0)) break
  }
  check(`L10 seed ${seed} perfect play wins`, playerTookLast, `piles ${p.piles.join(',')}`)
}

section('L11 — artifact ordering is unambiguous and spells the phrase')
for (const seed of SEEDS) {
  const p = build11(seed)
  const bytes = p.faces.map((f) => parseInt(f.glyph.replace('0x', ''), 16))
  check(`L11 seed ${seed} distinct bytes`, new Set(bytes).size === 6, bytes.join(','))

  // Sorting the placed faces by engraved byte must reproduce the press order.
  const sorted = [...p.faces].sort(
    (a, b) => parseInt(a.glyph.replace('0x', ''), 16) - parseInt(b.glyph.replace('0x', ''), 16),
  )
  check(
    `L11 seed ${seed} order matches`,
    sorted.map((f) => f.id).join() === p.correctOrder.join(),
  )
  const assembled = sorted.map((f) => f.caption).join(' ')
  check(`L11 seed ${seed} spells phrase`, assembled === p.phrase, assembled)
  check(`L11 seed ${seed} six faces`, p.faces.length === 6)
}

section('L12 — boss rounds each have exactly one solution')
for (const round of BOSS_ROUNDS) {
  const correct = round.options.filter((o) => o.correct)
  check(`L12 ${round.id} single answer`, correct.length === 1, `${correct.length} correct options`)
  check(`L12 ${round.id} has distractors`, round.options.length >= 3)
  check(
    `L12 ${round.id} every option explains itself`,
    round.options.every((o) => o.verdict.length > 20),
  )
}
check('L12 round count', BOSS_ROUNDS.length === 4)

section('story — beats reference real levels and are non-empty')
{
  const levelIds = new Set(LEVELS.map((l) => l.id))
  for (const [levelId, beats] of Object.entries(BEATS)) {
    check(`story beat target ${levelId} exists`, levelIds.has(levelId))
    for (const beat of [beats.before, beats.after]) {
      if (!beat) continue
      check(`beat ${beat.id} has lines`, beat.lines.length > 0)
      check(
        `beat ${beat.id} speakers valid`,
        beat.lines.every((l) => l.speaker in SPEAKERS),
      )
      check(`beat ${beat.id} act in range`, beat.act >= 1 && beat.act <= 3)
    }
  }
  // Every act must contain at least one mission.
  for (const act of [1, 2, 3]) {
    check(
      `act ${act} has missions`,
      LEVELS.some((l) => actForIndex(l.index).number === act),
    )
  }
  // Campaign indices must be a gapless 1..N run.
  const indices = LEVELS.map((l) => l.index).sort((a, b) => a - b)
  check(
    'campaign indices are gapless',
    indices.every((v, i) => v === i + 1),
    indices.join(','),
  )
}

console.log(`\n${'─'.repeat(52)}`)
if (failures === 0) {
  console.log(`ALL CLEAR — ${checks} checks passed.`)
} else {
  console.log(`${failures} FAILURES out of ${checks} checks.`)
  process.exitCode = 1
}

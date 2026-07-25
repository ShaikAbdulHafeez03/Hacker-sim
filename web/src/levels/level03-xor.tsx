import { useMemo, useState } from 'react'
import { bytesToHex, textToBytes, xorRepeatingKey } from '@/lib/ciphers'
import { makeRng } from '@/lib/rng'
import { KEY_WORDS } from '@/lib/wordlists'
import { AnswerBox } from '@/ui/AnswerBox'
import { DataBlock, SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Objective, useIntro } from './_shared'

const HEADER = 'BEGIN TRANSMISSION '
const CODES = ['GRAVEWATER', 'IRONVEIL', 'SALTMARSH', 'DRYHOLLOW', 'PALEHOUND']

export function buildPuzzle(seed: number) {
  const rng = makeRng(seed)
  const key = rng.pick(KEY_WORDS.filter((k) => k.length >= 5 && k.length <= 7))
  const code = rng.pick(CODES)

  const plain1 = `${HEADER}NODE SEVEN STATUS NOMINAL ALL CHANNELS QUIET`
  const plain2 = `${HEADER}OVERRIDE PASSPHRASE IS ${code} BURN AFTER USE`

  const keyBytes = textToBytes(key)
  const cipher1 = xorRepeatingKey(textToBytes(plain1), keyBytes)
  const cipher2 = xorRepeatingKey(textToBytes(plain2), keyBytes)

  return { key, code, plain1, plain2, cipher1, cipher2 }
}

/** Renders bytes as text, showing unprintables as a dot. */
function readable(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '·'))
    .join('')
}

function Level03({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])
  const [candidateKey, setCandidateKey] = useState('')
  const [derived, setDerived] = useState(false)

  useIntro(
    [
      ['Two messages. One keystream. Someone got lazy.', 'dim'],
      ['Message one uses the standard protocol header — you already know its plaintext.', 'system'],
      ['Known plaintext plus ciphertext equals key. That is the whole attack.', 'dim'],
    ],
    api,
  )

  // C1 ⊕ known header — the repeating key falls straight out.
  const keystreamLeak = useMemo(
    () => readable(xorRepeatingKey(puzzle.cipher1.slice(0, HEADER.length), textToBytes(HEADER))),
    [puzzle.cipher1],
  )

  const decrypt1 = useMemo(
    () => (candidateKey ? readable(xorRepeatingKey(puzzle.cipher1, textToBytes(candidateKey))) : ''),
    [candidateKey, puzzle.cipher1],
  )
  const decrypt2 = useMemo(
    () => (candidateKey ? readable(xorRepeatingKey(puzzle.cipher2, textToBytes(candidateKey))) : ''),
    [candidateKey, puzzle.cipher2],
  )

  const keyLooksRight = decrypt1.startsWith(HEADER)

  return (
    <div className="stack">
      <Objective>
        Both transmissions were encrypted with the same repeating XOR key. Recover the key
        from message one, use it on message two, and transmit the override passphrase.
      </Objective>

      <DataBlock label="ciphertext 1 (hex)" text={bytesToHex(puzzle.cipher1, ' ')} />
      <DataBlock label="ciphertext 2 (hex)" text={bytesToHex(puzzle.cipher2, ' ')} />

      <div className="mono-block" style={{ borderLeftColor: 'var(--cyan)' }}>
        known plaintext — every transmission on this channel opens with:
        <br />
        <span className="bright">"{HEADER}"</span>
      </div>

      <SectionHeading>step 1 — derive the keystream</SectionHeading>
      <div className="row wrap">
        <button
          className="btn ghost small"
          type="button"
          onClick={() => {
            setDerived(true)
            api.log(`XOR C1[0..${HEADER.length}] ⊕ "${HEADER.trim()}" → ${keystreamLeak}`, 'info')
          }}
        >
          compute C1 ⊕ known header
        </button>
        <span className="dim" style={{ fontSize: 11.5 }}>
          (P ⊕ K) ⊕ P = K
        </span>
      </div>
      {derived ? (
        <div className="stack sm">
          <div className="mono-block" style={{ borderLeftColor: 'var(--amber)', letterSpacing: '0.2em' }}>
            {keystreamLeak}
          </div>
          <p className="dim" style={{ margin: 0, fontSize: 11.5 }}>
            The key is short and it repeats. Read one full cycle off the line above.
          </p>
        </div>
      ) : null}

      <SectionHeading>step 2 — apply the key</SectionHeading>
      <div>
        <span className="field-label">candidate key</span>
        <input
          className="input"
          value={candidateKey}
          spellCheck={false}
          placeholder="type the repeating key…"
          onChange={(e) => setCandidateKey(e.target.value.toUpperCase())}
        />
      </div>

      {candidateKey ? (
        <div className="stack sm">
          <div
            className="mono-block"
            style={{ borderLeftColor: keyLooksRight ? 'var(--green)' : 'var(--line)', fontSize: 11.5 }}
          >
            <span className="dim">msg 1 → </span>
            {decrypt1}
          </div>
          <div
            className="mono-block"
            style={{ borderLeftColor: keyLooksRight ? 'var(--green)' : 'var(--line)', fontSize: 11.5 }}
          >
            <span className="dim">msg 2 → </span>
            {decrypt2}
          </div>
          {keyLooksRight ? (
            <p className="good" style={{ margin: 0 }}>
              ✓ Key confirmed — message one decodes to the known header.
            </p>
          ) : (
            <p className="dim" style={{ margin: 0, fontSize: 11.5 }}>
              Message one should start with the known header. It does not yet.
            </p>
          )}
        </div>
      ) : null}

      <AnswerBox
        label="override passphrase"
        answer={puzzle.code}
        onSolved={() => {
          api.log(`KEY RECOVERED :: ${puzzle.key}`, 'good')
          api.log('Key reuse turns a one-time pad into a substitution cipher.', 'dim')
          api.solve()
        }}
        onFailed={(value) => {
          api.aiSays('You are throwing words at a wall. XOR does not care about enthusiasm.')
          api.fail(`REJECTED: "${value.toUpperCase()}".`)
        }}
      />
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L03',
  index: 3,
  codename: 'KEYSTREAM BLEED',
  title: 'The same key twice is no key at all',
  difficulty: 'MODERATE',
  concepts: ['XOR', 'Known-plaintext attack', 'Key reuse', 'Stream ciphers'],
  briefing: [
    'Two archived transmissions, encrypted with the grid\'s legacy stream cipher.',
    'The operator used the same key for both — the one thing the manual forbids.',
    'Every transmission on this channel opens with the same protocol header.',
  ],
  aiIntro: [
    'This is the cipher the engineers were proud of.',
    'It is unbreakable, they said, provided the key is never reused.',
    'They reused it eleven thousand times.',
  ],
  aiDefeat: 'A flaw I inherited. I have already rotated the keystream. Enjoy the last time that worked.',
  tracePerSecond: 0.12,
  tools: ['xor', 'decode'],
  hints: [
    {
      cost: 6,
      text: 'XOR undoes itself. If C = P ⊕ K, then C ⊕ P gives you K back.',
    },
    {
      cost: 9,
      text: 'XOR the first 19 bytes of ciphertext 1 against the known header. The output repeats — that repetition is the key.',
    },
    {
      cost: 12,
      text: 'The key is a single uppercase word between 5 and 7 letters. Read one full cycle from the derived keystream.',
    },
  ],
  codex: [
    {
      id: 'codex-xor',
      title: 'XOR and the one-time pad',
      category: 'Modern Crypto',
      summary: 'The only provably unbreakable cipher — and the easiest one to ruin.',
      body: [
        'XOR (exclusive or) returns 1 when exactly one input is 1. It has three properties that make it the backbone of modern symmetric crypto:',
        '` A ⊕ A = 0        (self-cancelling)\n` A ⊕ 0 = A        (identity)\n` (A ⊕ B) ⊕ B = A  (its own inverse)',
        'A one-time pad XORs the plaintext against a truly random key that is as long as the message and never reused. Shannon proved this is information-theoretically secure: the ciphertext gives an attacker literally zero information about the plaintext.',
        'Every one of those conditions is load-bearing. Break "never reused" and the whole thing collapses.',
        '> If C₁ = P₁ ⊕ K and C₂ = P₂ ⊕ K, then C₁ ⊕ C₂ = P₁ ⊕ P₂. The key cancels itself out, and you are left with two plaintexts XORed together — which yields to guessing common words, a technique called crib dragging.',
      ],
      realWorld:
        'The Soviet VENONA cables were broken exactly this way: pad pages were duplicated under wartime pressure, and US analysts read decades of traffic. The same bug reappears whenever an engineer reuses a nonce with AES-GCM or ChaCha20.',
    },
    {
      id: 'codex-known-plaintext',
      title: 'Known-plaintext attacks',
      category: 'Modern Crypto',
      summary: 'Protocols are predictable, and predictability is a key you did not mean to hand over.',
      body: [
        'A known-plaintext attack is any attack where you already know some of the message. You almost always do: file headers, protocol banners, XML preambles, "Dear Sir", the word "the".',
        'Against a keystream cipher this is fatal — knowing n bytes of plaintext hands you n bytes of keystream, and if the keystream repeats, you have the key itself.',
        '> This is why modern ciphers are designed to resist chosen-plaintext attacks, a strictly harder standard: secure even if the attacker gets to pick the messages you encrypt.',
      ],
      realWorld:
        'Bletchley Park called known plaintext "cribs". Weather reports and the phrase "Keine besonderen Ereignisse" (nothing to report) helped break Enigma daily.',
    },
  ],
  Component: Level03,
}

export default level

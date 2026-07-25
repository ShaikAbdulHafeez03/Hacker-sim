import { useMemo, useRef, useState } from 'react'
import {
  atbash,
  fromBase32,
  fromBase64,
  fromBinary,
  fromHex,
  fromMorse,
  rot13,
  toBase32,
  toBase64,
  toBinary,
  toHex,
  toMorse,
} from '@/lib/ciphers'
import { makeRng } from '@/lib/rng'
import { AnswerBox } from '@/ui/AnswerBox'
import { DataBlock, SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Objective, StageRail, useIntro } from './_shared'

const SECRETS = [
  (code: string) => `VAULT KEY ${code} ROTATE ON CONTACT`,
  (code: string) => `RELAY PASSPHRASE ${code} DO NOT LOG`,
  (code: string) => `COLD STORAGE UNLOCK ${code} SINGLE USE`,
]
const CODES = ['TUNGSTEN', 'MERIDIAN', 'BLACKWELL', 'CINDERFALL', 'NIGHTJAR', 'ARGENTUM']

/** Wrapped plaintext → base32 → base64 → hex. Each layer has a distinct alphabet. */
export function buildPuzzle(seed: number) {
  const rng = makeRng(seed)
  const code = rng.pick(CODES)
  const plaintext = rng.pick(SECRETS)(code)
  const layer1 = toBase32(plaintext)
  const layer2 = toBase64(layer1)
  const payload = toHex(layer2, '')
  return { code, plaintext, payload }
}

interface Op {
  id: string
  label: string
  fn: (input: string) => string
}

const OPS: Op[] = [
  { id: 'fromHex', label: 'from hex', fn: fromHex },
  { id: 'fromBase64', label: 'from base64', fn: fromBase64 },
  { id: 'fromBase32', label: 'from base32', fn: fromBase32 },
  { id: 'fromBinary', label: 'from binary', fn: fromBinary },
  { id: 'fromMorse', label: 'from morse', fn: fromMorse },
  { id: 'rot13', label: 'rot13', fn: rot13 },
  { id: 'atbash', label: 'atbash', fn: atbash },
  { id: 'reverse', label: 'reverse', fn: (s) => [...s].reverse().join('') },
]

/**
 * Alphabet fingerprinting. Order matters — binary is a subset of hex, and
 * base32 is a subset of base64.
 */
export function fingerprint(value: string): { name: string; detail: string } {
  const s = value.trim()
  if (!s) return { name: 'empty', detail: 'nothing to analyse' }
  if (/^[01\s]+$/.test(s)) return { name: 'BINARY', detail: 'only 0 and 1, usually in groups of 8' }
  if (/^[.\-/\s]+$/.test(s)) return { name: 'MORSE', detail: 'dots, dashes and word separators' }
  if (/^[0-9a-fA-F\s]+$/.test(s) && s.replace(/\s/g, '').length % 2 === 0)
    return { name: 'HEX', detail: '0-9 and a-f only, always an even number of digits' }
  if (/^[A-Z2-7=\s]+$/.test(s)) return { name: 'BASE32', detail: 'uppercase A-Z plus 2-7, "=" padding' }
  if (/^[A-Za-z0-9+/=\s]+$/.test(s) && s.length > 8)
    return { name: 'BASE64', detail: 'mixed case, "+" and "/", "=" padding, length a multiple of 4' }
  return { name: 'PLAINTEXT', detail: 'readable characters — you are through' }
}

/* ------------------------------------------------- stage 1: sorting drill */

export type FormatId = 'HEX' | 'BASE64' | 'BASE32' | 'BINARY' | 'MORSE'

export interface Sample {
  id: string
  text: string
  format: FormatId
}

const BINS: { id: FormatId; label: string; tell: string }[] = [
  { id: 'HEX', label: 'hex', tell: '0-9 a-f, even length' },
  { id: 'BASE64', label: 'base64', tell: 'mixed case, + / =' },
  { id: 'BASE32', label: 'base32', tell: 'A-Z and 2-7 only' },
  { id: 'BINARY', label: 'binary', tell: 'only 0 and 1' },
  { id: 'MORSE', label: 'morse', tell: 'dots and dashes' },
]

/**
 * Seven characters minimum: Base64 of a shorter word is only eight characters,
 * which is too short to distinguish from plain text and gets fingerprinted as
 * PLAINTEXT rather than BASE64.
 */
const DRILL_WORDS = [
  'TERMINAL', 'REGISTRY', 'PROTOCOL', 'FRAGMENT', 'SPECTRUM', 'CHANNEL',
  'GATEWAY', 'PAYLOAD', 'CHECKSUM', 'MANIFEST', 'ARTIFACT', 'SEQUENCE',
  'HANDSHAKE', 'TRANSMIT', 'PERIMETER', 'BULKHEAD',
]

function encodeAs(word: string, format: FormatId): string {
  switch (format) {
    case 'HEX':
      return toHex(word, '')
    case 'BASE64':
      return toBase64(word)
    case 'BASE32':
      return toBase32(word)
    case 'BINARY':
      return toBinary(word)
    case 'MORSE':
      return toMorse(word)
  }
}

/**
 * Eight samples, at least one of every format.
 *
 * Encodings genuinely overlap — a Base32 string using only A-F and 2-7 is also
 * valid hex, and a Base64 string of only uppercase letters is also valid
 * Base32. A sample whose character set does not identify it uniquely would be
 * an unfair question, so every candidate is round-tripped through the same
 * fingerprint the player is being taught and discarded unless it agrees.
 */
export function buildSamples(seed: number): Sample[] {
  const rng = makeRng(seed ^ 0x5bf03635)
  const formats: FormatId[] = ['HEX', 'BASE64', 'BASE32', 'BINARY', 'MORSE']

  const unambiguous = (word: string, format: FormatId): string | null => {
    const text = encodeAs(word, format)
    return fingerprint(text).name === format ? text : null
  }

  const pickFor = (format: FormatId, index: number): Sample | null => {
    for (const word of rng.shuffle(DRILL_WORDS)) {
      const text = unambiguous(word, format)
      if (text) return { id: `sample-${index}`, text, format }
    }
    return null
  }

  const wanted: FormatId[] = rng.shuffle([
    ...formats,
    ...Array.from({ length: 3 }, () => rng.pick(formats)),
  ])

  const out: Sample[] = []
  for (const format of wanted) {
    const sample = pickFor(format, out.length)
    // If no word in the list encodes unambiguously in this format, fall back to
    // any format that works rather than shipping an unanswerable card.
    if (sample) {
      out.push(sample)
      continue
    }
    for (const alternative of formats) {
      const fallback = pickFor(alternative, out.length)
      if (fallback) {
        out.push(fallback)
        break
      }
    }
  }
  return out
}

function SortingDrill({
  samples,
  onResult,
  onComplete,
}: {
  samples: Sample[]
  onResult: (sample: Sample, guess: FormatId, correct: boolean) => void
  onComplete: () => void
}) {
  const [index, setIndex] = useState(0)
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const [hoverBin, setHoverBin] = useState<FormatId | null>(null)
  const [verdict, setVerdict] = useState<{ correct: boolean; key: number } | null>(null)
  const binRefs = useRef<Partial<Record<FormatId, HTMLDivElement | null>>>({})
  const cardRef = useRef<HTMLDivElement>(null)
  const grabOffset = useRef({ x: 0, y: 0 })

  const sample = samples[index]

  const binAt = (clientX: number, clientY: number): FormatId | null => {
    for (const bin of BINS) {
      const el = binRefs.current[bin.id]
      if (!el) continue
      const r = el.getBoundingClientRect()
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        return bin.id
      }
    }
    return null
  }

  const onPointerDown = (event: React.PointerEvent) => {
    if (!sample) return
    const rect = cardRef.current?.getBoundingClientRect()
    grabOffset.current = {
      x: rect ? event.clientX - rect.left - rect.width / 2 : 0,
      y: rect ? event.clientY - rect.top - rect.height / 2 : 0,
    }
    setDrag({ x: event.clientX, y: event.clientY })
    ;(event.target as HTMLElement).setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag) return
    setDrag({ x: event.clientX, y: event.clientY })
    setHoverBin(binAt(event.clientX, event.clientY))
  }

  const onPointerUp = (event: React.PointerEvent) => {
    if (!drag || !sample) return
    const target = binAt(event.clientX, event.clientY)
    setDrag(null)
    setHoverBin(null)
    if (!target) return

    const correct = target === sample.format
    onResult(sample, target, correct)
    setVerdict({ correct, key: Date.now() })

    if (correct) {
      const next = index + 1
      if (next >= samples.length) {
        onComplete()
      }
      setIndex(next)
    }
  }

  if (!sample) {
    return (
      <div className="mono-block" style={{ borderLeftColor: 'var(--green)' }}>
        ✓ Sorting drill complete — you can read the alphabets now.
      </div>
    )
  }

  return (
    <div className="stack sm">
      <div className="drill-stage">
        <div
          ref={cardRef}
          className={`drill-card ${drag ? 'dragging' : ''} ${verdict && !verdict.correct ? 'rejected' : ''}`}
          key={verdict?.key ?? 'card'}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            setDrag(null)
            setHoverBin(null)
          }}
          style={
            drag
              ? {
                  position: 'fixed',
                  left: drag.x - grabOffset.current.x,
                  top: drag.y - grabOffset.current.y,
                  transform: 'translate(-50%, -50%) rotate(-2deg) scale(1.04)',
                  zIndex: 120,
                }
              : undefined
          }
        >
          <span className="drill-label">sample {index + 1} / {samples.length} — drag me</span>
          <span className="drill-text">{sample.text}</span>
        </div>
        {drag ? <div className="drill-placeholder">drop it in a bin ↓</div> : null}
      </div>

      <div className="bin-row">
        {BINS.map((bin) => (
          <div
            key={bin.id}
            ref={(el) => {
              binRefs.current[bin.id] = el
            }}
            className={`bin ${hoverBin === bin.id ? 'hot' : ''}`}
          >
            <span className="bin-name">{bin.label}</span>
            <span className="bin-tell">{bin.tell}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------- the level */

function Level02({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])
  const samples = useMemo(() => buildSamples(seed), [seed])
  const [drillDone, setDrillDone] = useState(false)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [recipe, setRecipe] = useState<Op[]>([])

  useIntro(
    [
      ['Pulled a payload out of the grid message queue.', 'dim'],
      ['It is not encrypted. It is wrapped — several times.', 'system'],
      ['Identify each layer by its alphabet, then peel it.', 'dim'],
    ],
    api,
  )

  // Apply the recipe step by step, keeping every intermediate for display.
  const steps = useMemo(() => {
    const out: { op: Op | null; value: string; error: boolean }[] = [
      { op: null, value: puzzle.payload, error: false },
    ]
    let current = puzzle.payload
    for (const op of recipe) {
      try {
        const next = op.fn(current)
        // A decode that yields mostly unprintable bytes is a wrong turn, not a crash.
        const printable = next.replace(/[^\x20-\x7e]/g, '').length / Math.max(1, next.length)
        if (!next || printable < 0.85) {
          out.push({ op, value: next || '(empty)', error: true })
          break
        }
        current = next
        out.push({ op, value: next, error: false })
      } catch {
        out.push({ op, value: '× operation failed on this input', error: true })
        break
      }
    }
    return out
  }, [puzzle.payload, recipe])

  const last = steps[steps.length - 1]
  const current = last.error ? steps[steps.length - 2]?.value ?? puzzle.payload : last.value
  const detected = fingerprint(current)
  const solved = current.includes(puzzle.code)

  return (
    <div className="stack">
      <Objective>
        First learn to <strong>recognise</strong> the formats by dragging samples into the right
        bins. Then unwrap the real payload — it is wrapped in <strong>three</strong> layers — and
        transmit the key word inside.
      </Objective>

      <StageRail stages={['Sorting drill', 'Unwrap the payload']} current={drillDone ? 1 : 0} />

      {!drillDone ? (
        <>
          <div className="action-prompt">
            <span className="icon">▸</span>
            <span>
              <strong>Drag the sample card into a bin.</strong> Judge by the character set alone —
              each bin lists its tell. A wrong drop costs you the combo, and the card stays put
              until you get it right.
            </span>
          </div>
          <div className="row wrap">
            <span className="tag accent">score {score}</span>
            <span
              className="tag"
              style={combo > 1 ? { color: 'var(--amber)', borderColor: 'var(--amber)' } : undefined}
            >
              combo ×{combo}
            </span>
          </div>
          <SortingDrill
            samples={samples}
            onResult={(sample, guess, correct) => {
              if (correct) {
                setScore((s) => s + 60 + combo * 20)
                setCombo((c) => c + 1)
                api.log(`${sample.text.slice(0, 22)}… → ${sample.format} ✓`, 'good')
              } else {
                setCombo(0)
                api.addTrace(1.5)
                api.log(`that sample is not ${guess} — look at which characters appear`, 'bad')
              }
            }}
            onComplete={() => {
              setDrillDone(true)
              api.log('FORMAT DRILL PASSED — alphabets internalised.', 'good')
              api.aiSays('You can tell alphabets apart. A child can tell alphabets apart.')
            }}
          />
        </>
      ) : null}

      <DataBlock label="raw payload" text={puzzle.payload} />

      <SectionHeading>recipe</SectionHeading>
      <div className="row wrap" style={{ gap: 6 }}>
        {OPS.map((op) => (
          <button
            key={op.id}
            type="button"
            className="btn ghost small"
            onClick={() => setRecipe((r) => [...r, op])}
          >
            + {op.label}
          </button>
        ))}
        <button
          type="button"
          className="btn ghost small"
          disabled={!recipe.length}
          onClick={() => setRecipe((r) => r.slice(0, -1))}
        >
          undo
        </button>
        <button
          type="button"
          className="btn ghost small"
          disabled={!recipe.length}
          onClick={() => setRecipe([])}
        >
          reset
        </button>
      </div>

      <div className="stack sm">
        {steps.map((step, i) => (
          <div key={i} className="stack sm" style={{ gap: 3 }}>
            <span className="field-label" style={{ margin: 0 }}>
              {step.op ? `${i}. ${step.op.label}` : '0. raw payload'}
            </span>
            <div
              className="mono-block"
              style={{
                borderLeftColor: step.error ? 'var(--red)' : 'var(--accent)',
                maxHeight: 92,
                overflow: 'auto',
                fontSize: 11.5,
                color: step.error ? 'var(--red)' : undefined,
              }}
            >
              {step.error
                ? `× that operation does not fit this data — ${step.value.slice(0, 60)}`
                : step.value}
            </div>
          </div>
        ))}
      </div>

      <div className="row wrap">
        <span className="tag accent">detected: {detected.name}</span>
        <span className="dim" style={{ fontSize: 11.5 }}>
          {detected.detail}
        </span>
      </div>

      {solved ? (
        <p className="good" style={{ margin: 0 }}>
          ✓ Payload fully unwrapped. Read the key word and transmit it.
        </p>
      ) : null}

      <AnswerBox
        label="key word from the payload"
        answer={puzzle.code}
        onSolved={() => {
          api.log('PAYLOAD UNWRAPPED :: hex → base64 → base32 → plaintext', 'good')
          api.log('Encoding is not encryption. It never was.', 'dim')
          api.solve()
        }}
        onFailed={(value) => {
          api.aiSays('Guessing at the answer instead of decoding it. Predictable.')
          api.fail(`REJECTED: "${value.toUpperCase()}".`)
        }}
      />
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L02',
  index: 2,
  codename: 'PAYLOAD UNWRAP',
  title: 'Encoding is not encryption',
  difficulty: 'EASY',
  concepts: ['Base64', 'Base32', 'Hexadecimal', 'Format identification'],
  briefing: [
    'The message queue is full of machine-to-machine traffic wrapped for safe transport.',
    'Transport encoding exists to survive dumb pipes, not to keep secrets.',
    'Peel the layers and take what is inside.',
  ],
  aiIntro: [
    'They wrapped it three times and called it secure.',
    'Humans confuse "unreadable to me" with "unreadable".',
    'Go on. Unwrap it. I want to see how long it takes you.',
  ],
  aiDefeat: 'You can read an alphabet. Congratulations on reaching literacy.',
  tools: ['decode'],
  hints: [
    {
      cost: 5,
      text: 'Look at which characters appear. Only 0-9 and a-f? That is hexadecimal.',
    },
    {
      cost: 8,
      text: 'After the first layer you will see mixed-case letters with "=" on the end — the signature of Base64.',
    },
    {
      cost: 10,
      text: 'The third layer is uppercase letters and the digits 2-7 only. No 0, 1, 8 or 9. That is Base32.',
    },
  ],
  codex: [
    {
      id: 'codex-encoding',
      title: 'Encoding versus encryption',
      category: 'Encoding',
      summary: 'One is a change of clothes. The other is a locked door.',
      body: [
        'An encoding is a reversible representation change with no key: Base64, hex, URL-encoding, Morse. Anyone who recognises the format can undo it. Its purpose is transport safety — pushing arbitrary bytes through a channel that only tolerates text.',
        'Encryption is a transformation that requires a secret to reverse. Without the key, the output should be indistinguishable from noise.',
        '> If you can decode it without a key, it was never protecting anything. Base64 in a config file marked "encrypted password" is a bug, not a control.',
        'Each encoding has a fingerprint you can read off the character set alone:',
        '` hex     0-9 a-f, even length\n` base32  A-Z 2-7, "=" padding\n` base64  A-Z a-z 0-9 + /, "=" padding, length % 4 == 0\n` binary  0 and 1, groups of 8',
      ],
      realWorld:
        'JSON Web Tokens are three Base64url segments joined by dots. The payload is readable by anyone who has the token — the signature stops forgery, not reading.',
    },
    {
      id: 'codex-base64',
      title: 'How Base64 actually works',
      category: 'Encoding',
      summary: 'Three bytes in, four characters out — 24 bits regrouped as four 6-bit chunks.',
      body: [
        'Base64 takes 3 bytes (24 bits) and splits them into four 6-bit groups. Each group indexes a 64-character alphabet: A-Z, a-z, 0-9, + and /.',
        'Because 6 and 8 do not divide evenly, the input is padded to a multiple of 3 bytes and the padding is marked with "=" — which is why Base64 strings so often end in = or ==.',
        'The cost is size: output is always about 33% larger than input.',
        '` "Hi" → 01001000 01101001 → 010010 000110 1001(00) → "SGk="',
        'Base32 uses the same idea with 5-bit groups and a 32-character alphabet, which is why it avoids the easily-confused characters 0, 1 and 8.',
      ],
      realWorld:
        'Email attachments, data: URIs, TLS certificates in PEM form, and Kubernetes secrets are all Base64. That last one surprises people every year.',
    },
  ],
  Component: Level02,
}

export default level

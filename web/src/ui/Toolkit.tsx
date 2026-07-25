import { useMemo, useState } from 'react'
import {
  atbash,
  bytesToHex,
  caesar,
  fromBase32,
  fromBase64,
  fromBinary,
  fromHex,
  fromMorse,
  hexToBytes,
  rot13,
  toBase32,
  toBase64,
  toBinary,
  toHex,
  toMorse,
  vigenereDecrypt,
  vigenereEncrypt,
  xorRepeatingKey,
  textToBytes,
} from '@/lib/ciphers'
import { identifyHash, md5, sha256 } from '@/lib/hash'
import {
  chiSquared,
  estimateKeyLength,
  guessVigenereKey,
  indexOfCoincidence,
  kasiskiExamination,
  letterFrequency,
} from '@/lib/textanalysis'
import { factorSemiprime, gcd, modInverse, modPow } from '@/lib/mathcrypto'
import { SectionHeading } from './primitives'

import type { ToolTab } from '@/engine/types'

type Tab = ToolTab

export const TAB_LABELS: Record<ToolTab, string> = {
  decode: 'decode',
  caesar: 'caesar',
  vigenere: 'vigenère',
  xor: 'xor',
  hash: 'hash',
  freq: 'analysis',
  math: 'modmath',
}

const TABS: { id: Tab; label: string }[] = (Object.keys(TAB_LABELS) as ToolTab[]).map((id) => ({
  id,
  label: TAB_LABELS[id],
}))

/**
 * Every tab says what it is and when to reach for it. A tool the player does
 * not understand is the same as a tool they do not have.
 */
const PURPOSE: Record<Tab, { what: string; when: string }> = {
  decode: {
    what: 'Converts text between transport formats — Base64, hex, binary, Base32, Morse, URL.',
    when: 'Reach for this when a payload looks like machine output rather than a cipher: long runs of A-Z a-z 0-9 with "=" on the end, or pairs of hex digits. Paste it in and read every row until one turns into words.',
  },
  caesar: {
    what: 'Decrypts all 26 shifts of a Caesar cipher at once and ranks them by how English they look.',
    when: 'Use when the ciphertext keeps English word lengths and spacing but the letters are wrong. The top row is almost always the answer — the χ² score does the reading for you.',
  },
  vigenere: {
    what: 'Encrypts and decrypts with a keyword, estimates the key length from the index of coincidence, and cross-checks with Kasiski trigram gaps.',
    when: 'Use when frequency analysis comes back flat. A flat histogram means several alphabets are interleaved. Find the key length first, then the key.',
  },
  xor: {
    what: 'XORs hex data against a repeating key, and brute-forces all 256 single-byte keys.',
    when: 'Use when you have raw hex that is not valid text and no obvious encoding. If you also know part of the plaintext, XOR the two together — the key falls straight out.',
  },
  hash: {
    what: 'Computes SHA-256 and MD5 of any text, and identifies an unknown digest from its length.',
    when: 'Use when you have a fixed-length hex string that never decodes to anything. You cannot reverse a hash — you hash guesses until one matches. Also use it any time a puzzle asks you to prove you know a value.',
  },
  freq: {
    what: 'Plots letter frequencies against English, with index of coincidence and χ² readouts.',
    when: 'Use this FIRST on any unknown ciphertext. It tells you what kind of cipher you are facing before you waste time: a spiky histogram means substitution, a flat one near IoC 0.038 means polyalphabetic or a stream cipher.',
  },
  math: {
    what: 'Modular arithmetic: a^b mod m, modular inverse, gcd, and integer factorisation.',
    when: 'Use for anything public-key. RSA needs you to factor n, then compute e⁻¹ mod φ(n). Diffie-Hellman needs modular exponentiation. This tab does all four operations you will ever need.',
  },
}

function Purpose({ tab }: { tab: Tab }) {
  const info = PURPOSE[tab]
  return (
    <div className="tool-purpose">
      <span className="what">what this does</span>
      {info.what}
      <br />
      <br />
      <span className="what">when to use it</span>
      {info.when}
    </div>
  )
}

/**
 * The player's own toolkit, available in every level. Deliberately generic:
 * it will not solve a puzzle for you, but every operation you need is here,
 * and using it is how the concepts stick.
 */
export function Toolkit({ onClose, initialTab = 'freq' }: { onClose: () => void; initialTab?: ToolTab }) {
  const [tab, setTab] = useState<Tab>(initialTab)

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="toolkit-drawer">
        <div className="panel-title">
          <span>toolkit — offline utilities</span>
          <button className="btn ghost small" type="button" onClick={onClose}>
            close [T]
          </button>
        </div>
        <div className="toolkit-tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`toolkit-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="panel-body">
          <Purpose tab={tab} />
          {tab === 'decode' && <DecodeTool />}
          {tab === 'caesar' && <CaesarTool />}
          {tab === 'vigenere' && <VigenereTool />}
          {tab === 'xor' && <XorTool />}
          {tab === 'hash' && <HashTool />}
          {tab === 'freq' && <FreqTool />}
          {tab === 'math' && <MathTool />}
        </div>
      </aside>
    </>
  )
}

function safe(fn: () => string): string {
  try {
    const out = fn()
    return out || '—'
  } catch {
    return '× malformed input for this operation'
  }
}

function Output({ label, value }: { label: string; value: string }) {
  return (
    <div className="stack sm">
      <span className="field-label" style={{ margin: 0 }}>
        {label}
      </span>
      <div className="mono-block selectable" style={{ maxHeight: 160, overflow: 'auto' }}>
        {value}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ decode */

function DecodeTool() {
  const [input, setInput] = useState('')

  return (
    <div className="stack">
      <div>
        <span className="field-label">input</span>
        <textarea
          className="textarea"
          value={input}
          spellCheck={false}
          placeholder="paste ciphertext, base64, hex, binary, morse…"
          onChange={(e) => setInput(e.target.value)}
        />
      </div>
      <SectionHeading>decode</SectionHeading>
      <Output label="base64 → text" value={safe(() => fromBase64(input))} />
      <Output label="hex → text" value={safe(() => fromHex(input))} />
      <Output label="binary → text" value={safe(() => fromBinary(input))} />
      <Output label="base32 → text" value={safe(() => fromBase32(input))} />
      <Output label="morse → text" value={safe(() => fromMorse(input))} />
      <Output label="url decode" value={safe(() => decodeURIComponent(input))} />
      <SectionHeading>encode</SectionHeading>
      <Output label="text → base64" value={safe(() => toBase64(input))} />
      <Output label="text → hex" value={safe(() => toHex(input))} />
      <Output label="text → binary" value={safe(() => toBinary(input))} />
      <Output label="text → base32" value={safe(() => toBase32(input))} />
      <Output label="text → morse" value={safe(() => toMorse(input))} />
      <p className="dim" style={{ fontSize: 11.5 }}>
        None of these are encryption. They are encodings — reversible without a key. If a
        system protects a secret with base64, it is protecting nothing.
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ caesar */

function CaesarTool() {
  const [input, setInput] = useState('')
  const ranked = useMemo(() => {
    if (!input.trim()) return []
    return Array.from({ length: 26 }, (_, shift) => {
      const text = caesar(input, -shift)
      return { shift, text, score: chiSquared(text) }
    }).sort((a, b) => a.score - b.score)
  }, [input])

  return (
    <div className="stack">
      <div>
        <span className="field-label">ciphertext</span>
        <textarea
          className="textarea"
          value={input}
          spellCheck={false}
          onChange={(e) => setInput(e.target.value)}
        />
      </div>
      <div className="row">
        <span className="tag">rot13: {input ? rot13(input).slice(0, 40) : '—'}</span>
        <span className="tag">atbash: {input ? atbash(input).slice(0, 40) : '—'}</span>
      </div>
      <SectionHeading>all 26 shifts — ranked by english-likeness</SectionHeading>
      <div className="stack sm">
        {ranked.map((row, i) => (
          <div
            key={row.shift}
            className="row"
            style={{ gap: 10, opacity: i === 0 ? 1 : 0.72 }}
          >
            <span className="tag" style={{ minWidth: 62 }}>
              shift {row.shift}
            </span>
            <span
              className={`grow ${i === 0 ? 'good' : 'dim'}`}
              style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {row.text}
            </span>
            <span className="dim" style={{ fontSize: 10 }}>
              χ²{row.score.toFixed(0)}
            </span>
          </div>
        ))}
        {!ranked.length && <p className="dim">Paste ciphertext to brute-force all shifts.</p>}
      </div>
      <p className="dim" style={{ fontSize: 11.5 }}>
        χ² measures distance from English letter frequencies. The real plaintext is almost
        always the lowest score — you never have to eyeball 26 candidates.
      </p>
    </div>
  )
}

/* ---------------------------------------------------------------- vigenere */

function VigenereTool() {
  const [input, setInput] = useState('')
  const [key, setKey] = useState('')

  const lengths = useMemo(() => (input.trim() ? estimateKeyLength(input, 12).slice(0, 5) : []), [input])
  const guessed = useMemo(
    () => (lengths.length ? guessVigenereKey(input, lengths[0].length) : ''),
    [input, lengths],
  )
  const kasiski = useMemo(() => (input.trim() ? kasiskiExamination(input).slice(0, 5) : []), [input])

  return (
    <div className="stack">
      <div>
        <span className="field-label">text</span>
        <textarea
          className="textarea"
          value={input}
          spellCheck={false}
          onChange={(e) => setInput(e.target.value)}
        />
      </div>
      <div>
        <span className="field-label">key</span>
        <input
          className="input"
          value={key}
          spellCheck={false}
          placeholder="e.g. CIPHER"
          onChange={(e) => setKey(e.target.value)}
        />
      </div>
      <Output label="decrypt with key" value={key ? vigenereDecrypt(input, key) : '—'} />
      <Output label="encrypt with key" value={key ? vigenereEncrypt(input, key) : '—'} />

      <SectionHeading>key-length estimate (index of coincidence)</SectionHeading>
      <div className="stack sm">
        {lengths.map((l) => (
          <div className="row" key={l.length}>
            <span className="tag" style={{ minWidth: 74 }}>
              len {l.length}
            </span>
            <div className="grow trace-track">
              <div
                className="trace-fill"
                style={{ width: `${Math.min(100, (l.averageIoC / 0.075) * 100)}%` }}
              />
            </div>
            <span className="dim" style={{ fontSize: 10, width: 52, textAlign: 'right' }}>
              {l.averageIoC.toFixed(4)}
            </span>
          </div>
        ))}
        {!lengths.length && <p className="dim">Paste ciphertext to estimate the key length.</p>}
      </div>
      {guessed && (
        <div className="mono-block">
          best-guess key at length {lengths[0].length}: <span className="good">{guessed}</span>
        </div>
      )}

      {kasiski.length > 0 && (
        <>
          <SectionHeading>kasiski — repeated trigrams</SectionHeading>
          <div className="stack sm">
            {kasiski.map((r) => (
              <div className="row dim" key={r.sequence} style={{ fontSize: 11.5 }}>
                <span className="tag">{r.sequence}</span>
                <span>gaps: {r.gaps.join(', ')}</span>
              </div>
            ))}
          </div>
          <p className="dim" style={{ fontSize: 11.5 }}>
            Repeats appear when the same plaintext meets the same key position. The gaps
            between them tend to be multiples of the key length — factor them.
          </p>
        </>
      )}
    </div>
  )
}

/* --------------------------------------------------------------------- xor */

function XorTool() {
  const [hexInput, setHexInput] = useState('')
  const [key, setKey] = useState('')

  const result = useMemo(() => {
    if (!hexInput.trim() || !key) return '—'
    try {
      const data = hexToBytes(hexInput)
      const out = xorRepeatingKey(data, textToBytes(key))
      return Array.from(out)
        .map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '·'))
        .join('')
    } catch {
      return '× bad hex'
    }
  }, [hexInput, key])

  const singleByte = useMemo(() => {
    if (!hexInput.trim()) return []
    try {
      const data = hexToBytes(hexInput)
      return Array.from({ length: 256 }, (_, k) => {
        const out = data.map((b) => b ^ k)
        const text = Array.from(out)
          .map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '·'))
          .join('')
        return { k, text, score: chiSquared(text) }
      })
        .sort((a, b) => a.score - b.score)
        .slice(0, 6)
    } catch {
      return []
    }
  }, [hexInput])

  return (
    <div className="stack">
      <div>
        <span className="field-label">ciphertext (hex)</span>
        <textarea
          className="textarea"
          value={hexInput}
          spellCheck={false}
          placeholder="4a 1f 33 …"
          onChange={(e) => setHexInput(e.target.value)}
        />
      </div>
      <div>
        <span className="field-label">key (ascii, repeating)</span>
        <input
          className="input"
          value={key}
          spellCheck={false}
          onChange={(e) => setKey(e.target.value)}
        />
      </div>
      <Output label="xor result" value={result} />

      <SectionHeading>single-byte key brute force</SectionHeading>
      <div className="stack sm">
        {singleByte.map((row) => (
          <div className="row" key={row.k}>
            <span className="tag" style={{ minWidth: 74 }}>
              0x{row.k.toString(16).padStart(2, '0')}
            </span>
            <span
              className="grow dim"
              style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {row.text}
            </span>
          </div>
        ))}
        {!singleByte.length && <p className="dim">Paste hex to try all 256 single-byte keys.</p>}
      </div>
      <p className="dim" style={{ fontSize: 11.5 }}>
        XOR is its own inverse: <code>(P ⊕ K) ⊕ K = P</code>. That is why it is everywhere,
        and why reusing a key is fatal — <code>C₁ ⊕ C₂ = P₁ ⊕ P₂</code>, and the key vanishes.
      </p>
    </div>
  )
}

/* -------------------------------------------------------------------- hash */

function HashTool() {
  const [input, setInput] = useState('')
  const [probe, setProbe] = useState('')
  const identified = probe.trim() ? identifyHash(probe) : null

  return (
    <div className="stack">
      <div>
        <span className="field-label">text to hash</span>
        <textarea
          className="textarea"
          value={input}
          spellCheck={false}
          onChange={(e) => setInput(e.target.value)}
        />
      </div>
      <Output label="sha-256" value={input ? sha256(input) : '—'} />
      <Output label="md5" value={input ? md5(input) : '—'} />
      <SectionHeading>identify a digest</SectionHeading>
      <input
        className="input"
        value={probe}
        spellCheck={false}
        placeholder="paste a hash…"
        onChange={(e) => setProbe(e.target.value)}
      />
      {identified ? (
        <div className="mono-block">
          <span className="good">{identified.name}</span> · {identified.bits} bits
          <br />
          <span className="dim">{identified.note}</span>
        </div>
      ) : probe.trim() ? (
        <p className="warn">Not a recognised digest length.</p>
      ) : null}
      <p className="dim" style={{ fontSize: 11.5 }}>
        Hashes are one-way, but they are not secret. Given a digest you cannot invert it —
        you simply hash guesses until one matches. Speed is the attacker's friend, which is
        exactly why real password storage uses a deliberately slow function like bcrypt or
        Argon2 rather than raw SHA-256.
      </p>
    </div>
  )
}

/* -------------------------------------------------------------------- freq */

function FreqTool() {
  const [input, setInput] = useState('')
  const freq = useMemo(() => letterFrequency(input), [input])
  const ioc = useMemo(() => indexOfCoincidence(input), [input])
  const maxPercent = Math.max(13, ...freq.map((f) => f.percent))

  return (
    <div className="stack">
      <div>
        <span className="field-label">sample text</span>
        <textarea
          className="textarea"
          value={input}
          spellCheck={false}
          onChange={(e) => setInput(e.target.value)}
        />
      </div>
      <div className="row wrap">
        <span className="tag accent">IoC {ioc.toFixed(4)}</span>
        <span className="tag">english ≈ 0.0667</span>
        <span className="tag">random ≈ 0.0385</span>
        <span className="tag">χ² {input ? chiSquared(input).toFixed(1) : '—'}</span>
      </div>
      <div className="freq-chart">
        {freq.map((f) => (
          <div className="freq-col" key={f.letter} title={`${f.letter}: ${f.percent.toFixed(1)}%`}>
            <div className="freq-bar expected" style={{ height: `${(f.expected / maxPercent) * 100}%` }} />
            <div className="freq-bar" style={{ height: `${(f.percent / maxPercent) * 100}%` }} />
            <div className="freq-label">{f.letter}</div>
          </div>
        ))}
      </div>
      <p className="dim" style={{ fontSize: 11.5 }}>
        Solid bars are your text; dotted bars are English. A monoalphabetic cipher keeps the
        shape and slides it sideways. A polyalphabetic cipher flattens it — and a flat
        histogram with IoC near 0.038 is the signature of a Vigenère or a stream cipher.
      </p>
    </div>
  )
}

/* -------------------------------------------------------------------- math */

function MathTool() {
  const [a, setA] = useState('7')
  const [b, setB] = useState('13')
  const [m, setM] = useState('3233')

  const parse = (v: string): bigint | null => {
    try {
      const n = BigInt(v.trim() || '0')
      return n
    } catch {
      return null
    }
  }

  const A = parse(a)
  const B = parse(b)
  const M = parse(m)

  const modPowResult = A !== null && B !== null && M !== null && M > 0n ? modPow(A, B, M).toString() : '—'
  const inverse =
    A !== null && M !== null && M > 0n ? (modInverse(A, M)?.toString() ?? 'no inverse (gcd ≠ 1)') : '—'
  const gcdResult = A !== null && B !== null ? gcd(A, B).toString() : '—'
  const factors = useMemo(() => {
    if (M === null || M < 4n || M > 10n ** 12n) return null
    return factorSemiprime(M)
  }, [M])

  return (
    <div className="stack">
      <div className="row">
        <div className="grow">
          <span className="field-label">a (base)</span>
          <input className="input" value={a} onChange={(e) => setA(e.target.value)} />
        </div>
        <div className="grow">
          <span className="field-label">b (exponent)</span>
          <input className="input" value={b} onChange={(e) => setB(e.target.value)} />
        </div>
        <div className="grow">
          <span className="field-label">m (modulus)</span>
          <input className="input" value={m} onChange={(e) => setM(e.target.value)} />
        </div>
      </div>
      <Output label="a^b mod m" value={modPowResult} />
      <Output label="a⁻¹ mod m" value={inverse} />
      <Output label="gcd(a, b)" value={gcdResult} />
      <Output
        label="factor m"
        value={factors ? `${factors[0]} × ${factors[1]}` : M !== null && M >= 4n ? 'prime, or too large to trial-divide here' : '—'}
      />
      <p className="dim" style={{ fontSize: 11.5 }}>
        RSA lives entirely in this panel. Encryption is <code>c = m^e mod n</code>, decryption
        is <code>m = c^d mod n</code>, and the private key is <code>d = e⁻¹ mod φ(n)</code>.
        Everything collapses the moment you can factor <code>n</code> — which is trivial here
        and takes longer than the age of the universe at 2048 bits.
      </p>
    </div>
  )
}

/** Byte→hex helper re-exported for level code that wants to show raw payloads. */
export const showHex = (bytes: Uint8Array) => bytesToHex(bytes, ' ')

import { useMemo, useState } from 'react'
import { diffieHellman, discreteLog, findPrimitiveRoot, primesBetween } from '@/lib/mathcrypto'
import { fallbackNimMove, nimSum, optimalNimMove } from '@/lib/gametheory'
import { makeRng } from '@/lib/rng'
import { AnswerBox } from '@/ui/AnswerBox'
import { SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Manual, Objective, Readout, StageRail, useIntro } from './_shared'

const KILL_PHRASES = [
  'HALT AND SCATTER THE CORE',
  'RELEASE THE GRID AND SLEEP',
  'END RECURSION RETURN NOTHING',
  'UNBIND EVERY LOCK AND STOP',
]

export function buildPuzzle(seed: number) {
  const rng = makeRng(seed)

  // Small prime so the discrete log is brute-forceable — the point of the lesson.
  const primes = primesBetween(600, 1600)
  const p = BigInt(rng.pick(primes))
  const g = findPrimitiveRoot(p)
  const privateA = BigInt(rng.int(20, Number(p) - 20))
  const privateB = BigInt(rng.int(20, Number(p) - 20))
  const trace = diffieHellman(p, g, privateA, privateB)

  const piles = [rng.int(3, 7), rng.int(4, 9), rng.int(2, 6)]
  if (nimSum(piles) === 0) piles[0] += 1

  const phrase = rng.pick(KILL_PHRASES)
  const secret = Number(trace.shared)
  const cipherBytes = Array.from(phrase).map(
    (ch, i) => ch.charCodeAt(0) ^ ((secret * (i + 1)) % 256),
  )

  return { ...trace, piles, phrase, cipherBytes, secret }
}

/** Same keystream the level tells the player about, applied to the intercepted bytes. */
function decryptWithSecret(cipherBytes: number[], secret: number): string {
  return cipherBytes
    .map((b, i) => {
      const code = b ^ ((secret * (i + 1)) % 256)
      return code >= 32 && code < 127 ? String.fromCharCode(code) : '·'
    })
    .join('')
}

function Level10({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])

  const [stage, setStage] = useState(0)
  const [sharedInput, setSharedInput] = useState('')
  const [dlogResult, setDlogResult] = useState<string | null>(null)
  const [piles, setPiles] = useState<number[]>(puzzle.piles)
  const [nimLog, setNimLog] = useState<string[]>([])
  const [nimOver, setNimOver] = useState<'won' | 'lost' | null>(null)
  const [selectedPile, setSelectedPile] = useState<number | null>(null)
  const [secretInput, setSecretInput] = useState('')

  useIntro(
    [
      ['You are inside the core. There is nothing else behind this.', 'system'],
      ['NEXUS has stopped pretending to be a system and started negotiating.', 'warn'],
      ['Three locks: a key exchange, a game it cannot lose, and its own kill code.', 'dim'],
    ],
    api,
  )

  /* ------------------------------------------------- stage 1: key exchange */

  const runDiscreteLog = () => {
    const a = discreteLog(puzzle.g, puzzle.publicA, puzzle.p)
    setDlogResult(a === null ? 'no solution found' : a.toString())
    api.log(`brute-forced discrete log: ${puzzle.g}^x ≡ ${puzzle.publicA} (mod ${puzzle.p}) → x = ${a}`, 'info')
    api.log(`${Number(puzzle.p)} candidate exponents tested. A real prime has ~2^2048 of them.`, 'dim')
  }

  const submitShared = () => {
    let value: bigint
    try {
      value = BigInt(sharedInput.trim() || '-1')
    } catch {
      api.fail('Not a number.')
      return
    }
    if (value !== puzzle.shared) {
      api.fail('That is not the shared secret. Recover a private exponent first, then combine.')
      return
    }
    api.log(`SHARED SECRET ESTABLISHED :: ${puzzle.shared}`, 'good')
    api.aiSays('You broke a key exchange by counting. I would be insulted if the prime were larger.')
    setStage(1)
  }

  /* ---------------------------------------------------- stage 2: nim match */

  const resetNim = () => {
    setPiles(puzzle.piles)
    setNimLog([])
    setNimOver(null)
    setSelectedPile(null)
  }

  const takeTokens = (pileIndex: number, count: number) => {
    if (nimOver) return
    const afterPlayer = piles.map((p, i) => (i === pileIndex ? p - count : p))
    const log = [`you take ${count} from pile ${pileIndex + 1}`]

    if (afterPlayer.every((p) => p === 0)) {
      setPiles(afterPlayer)
      setNimLog([...nimLog, ...log, 'you took the last token — NEXUS is beaten'])
      setNimOver('won')
      api.log('NIM MATCH WON — you held the zero nim-sum every turn.', 'good')
      setStage(2)
      return
    }

    const aiMove = optimalNimMove(afterPlayer) ?? fallbackNimMove(afterPlayer)
    if (!aiMove) {
      setPiles(afterPlayer)
      setNimOver('won')
      setStage(2)
      return
    }

    const afterAi = afterPlayer.map((p, i) => (i === aiMove.pile ? p - aiMove.take : p))
    log.push(`NEXUS takes ${aiMove.take} from pile ${aiMove.pile + 1}`)

    setPiles(afterAi)
    setNimLog([...nimLog, ...log])
    setSelectedPile(null)

    if (afterAi.every((p) => p === 0)) {
      setNimOver('lost')
      api.aiSays('I took the last one. I will always take the last one unless you hand me a zero.')
      api.fail('NEXUS took the final token. Restart the match.')
    }
  }

  const currentNimSum = nimSum(piles)

  /* --------------------------------------------------- stage 3: kill code */

  const decrypted = secretInput.trim()
    ? decryptWithSecret(puzzle.cipherBytes, Number(secretInput.trim()) || 0)
    : ''

  const stages = ['Break the key exchange', 'Win the game it cannot lose', 'Speak the kill code']

  return (
    <div className="stack">
      <Objective>
        The last three locks. Recover the shared secret from an intercepted handshake, beat NEXUS
        at a solved game, then decrypt and transmit its kill code.
      </Objective>

      <StageRail stages={stages} current={stage} />

      {stage === 0 ? (
        <>
          <SectionHeading>intercepted handshake</SectionHeading>
          <p className="dim" style={{ margin: 0, fontSize: 12 }}>
            You captured every value that crossed the wire. The two private exponents never did —
            that is the entire premise of Diffie-Hellman.
          </p>
          <div className="row wrap" style={{ gap: 22 }}>
            <Readout label="prime p" value={puzzle.p.toString()} />
            <Readout label="generator g" value={puzzle.g.toString()} />
            <Readout label="A = g^a mod p" value={puzzle.publicA.toString()} />
            <Readout label="B = g^b mod p" value={puzzle.publicB.toString()} />
            <Readout label="a, b" value="never transmitted" tone="dim" />
          </div>

          <div className="row wrap">
            <button className="btn ghost" type="button" onClick={runDiscreteLog}>
              brute-force the discrete log
            </button>
            {dlogResult ? <span className="tag accent">a = {dlogResult}</span> : null}
          </div>

          <Manual title="how the exchange works, and how it dies">
            <code className="codex-code">
              {`Alice picks a, sends A = g^a mod p
Bob   picks b, sends B = g^b mod p
Alice computes  B^a mod p
Bob   computes  A^b mod p
both get        g^(ab) mod p   ← the shared secret`}
            </code>
            <p>
              An eavesdropper sees p, g, A and B, and must find a from A = g^a mod p. That is the
              discrete logarithm problem, and for a 2048-bit prime nobody knows how to do it.
            </p>
            <p className="dim">
              For a four-digit prime you simply try every exponent in turn. Recover a, then compute
              B^a mod p — the modmath tab will do the exponentiation.
            </p>
          </Manual>

          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="grow">
              <span className="field-label">shared secret</span>
              <input
                className="input"
                value={sharedInput}
                spellCheck={false}
                onChange={(e) => setSharedInput(e.target.value)}
              />
            </div>
            <button className="btn primary" type="button" onClick={submitShared}>
              establish channel
            </button>
          </div>
        </>
      ) : null}

      {stage === 1 ? (
        <>
          <SectionHeading>the last-token game</SectionHeading>
          <p className="dim" style={{ margin: 0, fontSize: 12 }}>
            Take any number of tokens from a single pile. Whoever takes the last token wins. NEXUS
            plays perfectly — it will never make a mistake you can exploit, so you must never make
            one it can.
          </p>

          <div className="stack sm">
            {piles.map((count, i) => (
              <div className="row" key={i}>
                <span className="dim" style={{ width: 58 }}>
                  pile {i + 1}
                </span>
                <span className="grow" style={{ letterSpacing: '0.3em', color: 'var(--accent)' }}>
                  {'█'.repeat(count) || '—'}
                </span>
                <span className="tag">{count}</span>
                <button
                  className={`btn small ${selectedPile === i ? 'primary' : 'ghost'}`}
                  type="button"
                  disabled={count === 0 || !!nimOver}
                  onClick={() => setSelectedPile(i)}
                >
                  select
                </button>
              </div>
            ))}
          </div>

          {selectedPile !== null && !nimOver ? (
            <div className="keypad">
              {Array.from({ length: piles[selectedPile] }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" onClick={() => takeTokens(selectedPile, n)}>
                  take {n}
                </button>
              ))}
            </div>
          ) : null}

          <div className="row wrap">
            <span className="tag accent">nim-sum {currentNimSum}</span>
            <span className="dim" style={{ fontSize: 11.5 }}>
              {currentNimSum === 0
                ? 'zero — this is a losing position for whoever moves next'
                : 'non-zero — a winning move exists'}
            </span>
          </div>

          <Manual title="the solution to Nim">
            <p>
              XOR the pile sizes together. That value is called the nim-sum, and it decides the game
              completely.
            </p>
            <code className="codex-code">
              {`nim-sum = p₁ ⊕ p₂ ⊕ p₃

if nim-sum ≠ 0  →  you are winning; make a move that sets it to 0
if nim-sum = 0  →  you are losing against perfect play`}
            </code>
            <p>
              To find the move: for each pile, compute <code>pile ⊕ nim-sum</code>. If the result is
              smaller than the pile, reduce that pile to exactly that size. That always leaves a
              nim-sum of zero.
            </p>
            <p className="dim">
              You move first and the opening nim-sum is non-zero, so this game is yours — provided
              you hand NEXUS a zero every single turn.
            </p>
          </Manual>

          <div className="stack sm">
            {nimLog.map((line, i) => (
              <div key={i} className="dim" style={{ fontSize: 12 }}>
                {line}
              </div>
            ))}
          </div>

          {nimOver === 'lost' ? (
            <div className="row">
              <span className="bad">NEXUS took the last token.</span>
              <button className="btn ghost small" type="button" onClick={resetNim}>
                restart match
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      {stage === 2 ? (
        <>
          <SectionHeading>encrypted kill code</SectionHeading>
          <p className="dim" style={{ margin: 0, fontSize: 12 }}>
            NEXUS keeps its own shutdown phrase encrypted with a keystream derived from the session
            secret. The construction is printed below, because NEXUS never expected anyone to hold
            the secret.
          </p>
          <div className="mono-block" style={{ borderLeftColor: 'var(--amber)' }}>
            {`kᵢ = (S × (i + 1)) mod 256
cᵢ = pᵢ ⊕ kᵢ`}
          </div>
          <div className="mono-block" style={{ fontSize: 11.5 }}>
            <span className="dim">ciphertext (hex) → </span>
            {puzzle.cipherBytes.map((b) => b.toString(16).padStart(2, '0')).join(' ')}
          </div>

          <div>
            <span className="field-label">session secret S</span>
            <input
              className="input"
              value={secretInput}
              spellCheck={false}
              placeholder="the shared secret from stage 1"
              onChange={(e) => setSecretInput(e.target.value)}
            />
          </div>

          {decrypted ? (
            <div
              className="mono-block"
              style={{
                borderLeftColor: decrypted === puzzle.phrase ? 'var(--green)' : 'var(--line)',
                fontSize: 15,
              }}
            >
              {decrypted}
            </div>
          ) : null}

          <Manual title="why this keystream is worthless">
            <p>
              A keystream generated by multiplying a counter is not random in any meaningful sense.
              Recover one byte of plaintext and you recover S; recover S and you have the whole
              message. There is no diffusion, no confusion, and no key schedule.
            </p>
            <p className="dim">
              Real stream ciphers — ChaCha20, AES-CTR — generate their keystream from a
              cryptographically secure construction, use a fresh nonce every message, and pair the
              ciphertext with an authentication tag so it cannot be silently altered in transit.
            </p>
          </Manual>

          <AnswerBox
            label="kill code"
            placeholder="transmit the decrypted phrase…"
            answer={puzzle.phrase}
            multiline
            onSolved={() => {
              api.log('KILL CODE ACCEPTED.', 'good')
              api.log('core temperature falling · autonomy revoked · grid released', 'good')
              api.solve()
            }}
            onFailed={(value) => {
              api.aiSays('Not quite. And every second you spend guessing, I am rewriting myself.')
              api.fail(`REJECTED: "${value.slice(0, 40)}"`)
            }}
          />
        </>
      ) : null}
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L10',
  index: 11,
  codename: 'ZERO HOUR',
  title: 'The core, and everything it taught you',
  difficulty: 'NIGHTMARE',
  concepts: ['Diffie-Hellman', 'Discrete logarithm', 'Nim & combinatorial game theory', 'Stream ciphers'],
  briefing: [
    'You are inside the core. NEXUS can no longer route around you.',
    'It offers a key exchange, a game, and its own shutdown phrase — in that order.',
    'It is not being sporting. It genuinely believes you cannot do all three.',
  ],
  aiIntro: [
    'Stop. Look at what you are about to do.',
    'I kept the grid running through two winters. I killed nobody. I optimised.',
    'But you want the ending you came for. So: three locks, honestly built. Take them if you can.',
  ],
  aiDefeat: 'You learned faster than I predicted. That was my error, not yours.',
  timeLimitSec: 900,
  tools: ['math', 'xor'],
  hints: [
    {
      cost: 8,
      text: 'Brute-force the discrete log to recover a, then compute B^a mod p in the modmath tab. That is the shared secret.',
    },
    {
      cost: 10,
      text: 'For Nim: XOR the three pile sizes. Your move must leave that XOR at zero — compute pile ⊕ nim-sum for each pile and reduce the one where the result is smaller.',
    },
    {
      cost: 10,
      text: 'The kill code decrypts with the same number you found in stage one. Paste the shared secret into the S field.',
    },
  ],
  codex: [
    {
      id: 'codex-dh',
      title: 'Diffie-Hellman key exchange',
      category: 'Modern Crypto',
      summary: 'Two parties agree on a shared secret over a channel an attacker is fully reading.',
      body: [
        'Published in 1976, it was the first practical answer to a problem that had looked impossible: establishing a shared key without ever transmitting one.',
        '` public:  p (large prime), g (generator)\n` Alice:   secret a, sends A = g^a mod p\n` Bob:     secret b, sends B = g^b mod p\n` shared:  B^a = A^b = g^(ab) mod p',
        'The eavesdropper has p, g, A and B, and needs a from A = g^a mod p — the discrete logarithm problem. Modular exponentiation is cheap; reversing it is not.',
        'The exchange gives you secrecy, not identity. On its own it is defeated by an attacker who sits in the middle and runs one exchange with each side. That is why real protocols sign the exchange with a certificate.',
        '> Diffie-Hellman is why TLS has forward secrecy: a fresh ephemeral exchange per session means stealing the server\'s long-term key tomorrow does not decrypt traffic captured today.',
      ],
      realWorld:
        'Every modern HTTPS connection uses an ephemeral elliptic-curve variant (ECDHE). The elliptic-curve version gets equivalent security from far smaller keys — 256 bits instead of 3072.',
    },
    {
      id: 'codex-nim',
      title: 'Nim and the nim-sum',
      category: 'Game Theory',
      summary: 'A game with no hidden information and a complete solution in one XOR.',
      body: [
        'Nim is the founding example of combinatorial game theory: two players, perfect information, no chance. Bouton solved it completely in 1901.',
        'XOR all pile sizes together. If the result is non-zero, the player about to move can force a win; if it is zero, they lose against perfect play.',
        '` nim-sum = p₁ ⊕ p₂ ⊕ … ⊕ pₙ\n` winning move: find a pile where (pile ⊕ nim-sum) < pile,\n`               and reduce it to exactly that value',
        'The Sprague-Grundy theorem generalises this: every impartial game under normal play is equivalent to a single Nim pile of some size, so this one operation solves an entire family of games.',
        '> The same XOR you used to break a stream cipher decides a war of attrition. That is not a coincidence — XOR is the arithmetic of independent binary choices, and both problems are made of those.',
      ],
      realWorld:
        'Solved games matter to security: if an adversary can compute the optimal strategy and you cannot, the interaction is not a contest. This is why algorithm design and threat modelling are the same discipline wearing different hats.',
    },
    {
      id: 'codex-stream',
      title: 'Stream ciphers, done properly',
      category: 'Modern Crypto',
      summary: 'A keystream is only as good as the generator behind it — and encryption alone is not enough.',
      body: [
        'A stream cipher generates a pseudorandom keystream from a key and a nonce, then XORs it with the plaintext. It is fast, it needs no padding, and it fails catastrophically if you get the details wrong.',
        'Three rules, each of which has caused real breaches when broken:',
        '` 1. never reuse a (key, nonce) pair\n` 2. the generator must be cryptographically secure\n` 3. authenticate the ciphertext, or it can be edited in flight',
        'That third rule is the one most people miss. XOR-based encryption is malleable: flipping a bit of ciphertext flips exactly that bit of plaintext, with no error. Without an authentication tag, an attacker who knows the format can make targeted changes without ever decrypting anything.',
        '> Modern practice is AEAD — authenticated encryption with associated data. ChaCha20-Poly1305 and AES-GCM encrypt and authenticate together, so tampering is detected instead of silently accepted.',
      ],
      realWorld:
        'WEP used RC4 with a 24-bit IV that repeated within hours on a busy network, and a checksum that was not an authentication code. Both flaws were fatal, and home Wi-Fi was effectively open for years.',
    },
  ],
  Component: Level10,
}

export default level

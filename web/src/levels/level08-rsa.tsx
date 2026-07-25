import { useMemo, useState } from 'react'
import {
  blocksToText,
  factorSemiprime,
  gcd,
  isPrime,
  modInverse,
  modPow,
  primesBetween,
  rsaEncryptNumber,
  textToBlocks,
} from '@/lib/mathcrypto'
import { makeRng } from '@/lib/rng'
import { AnswerBox } from '@/ui/AnswerBox'
import { SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Manual, Objective, Readout, StageRail, useIntro } from './_shared'

const CODES = ['HELIOS', 'VANGUARD', 'IRONGATE', 'NIGHTFALL', 'STARLING', 'BLACKROOT']
const E_CANDIDATES = [3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n]

export function buildPuzzle(seed: number) {
  const rng = makeRng(seed)
  const pool = primesBetween(101, 401)
  let p = BigInt(rng.pick(pool))
  let q = BigInt(rng.pick(pool))
  while (q === p) q = BigInt(rng.pick(pool))
  if (p > q) [p, q] = [q, p]

  const n = p * q
  const phi = (p - 1n) * (q - 1n)
  const e = E_CANDIDATES.find((c) => gcd(c, phi) === 1n) ?? 65537n
  const d = modInverse(e, phi) as bigint

  const code = rng.pick(CODES)
  const blocks = textToBlocks(code)
  const cipher = blocks.map((m) => rsaEncryptNumber(m, e, n))

  return { p, q, n, phi, e, d, code, cipher }
}

function Level08({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])

  const [stage, setStage] = useState(0)
  const [pInput, setPInput] = useState('')
  const [qInput, setQInput] = useState('')
  const [phiInput, setPhiInput] = useState('')
  const [dInput, setDInput] = useState('')
  const [decrypted, setDecrypted] = useState<string | null>(null)
  const [factorCursor, setFactorCursor] = useState<number | null>(null)

  useIntro(
    [
      ['The core uses public-key crypto. Its public key is, by design, public.', 'dim'],
      ['n and e are printed on every packet. d is not.', 'system'],
      ['But d is derivable from n — if you can factor it. Theirs is 5 digits long.', 'warn'],
    ],
    api,
  )

  const parse = (value: string): bigint | null => {
    const trimmed = value.trim()
    if (!/^\d+$/.test(trimmed)) return null
    try {
      return BigInt(trimmed)
    } catch {
      return null
    }
  }

  const runTrialDivision = () => {
    const found = factorSemiprime(puzzle.n)
    if (!found) return
    setFactorCursor(Number(found[0]))
    api.log(`trial division: smallest factor of ${puzzle.n} is ${found[0]}`, 'info')
    api.log(`${puzzle.n} = ${found[0]} × ${found[1]}`, 'info')
  }

  const submitFactors = () => {
    const p = parse(pInput)
    const q = parse(qInput)
    if (p === null || q === null || p * q !== puzzle.n) {
      api.fail(`p × q must equal n = ${puzzle.n}.`)
      return
    }
    if (!isPrime(p) || !isPrime(q)) {
      api.fail('Both factors must be prime.')
      return
    }
    api.log(`FACTORED :: n = ${p} × ${q}`, 'good')
    setStage(1)
  }

  const submitPhi = () => {
    const phi = parse(phiInput)
    if (phi === null || phi !== puzzle.phi) {
      api.fail('φ(n) is wrong. For a semiprime, φ(n) = (p − 1)(q − 1).')
      return
    }
    api.log(`φ(${puzzle.n}) = ${phi}`, 'good')
    setStage(2)
  }

  const submitD = () => {
    const d = parse(dInput)
    if (d === null || (puzzle.e * d) % puzzle.phi !== 1n) {
      api.fail(`d is wrong. It must satisfy e·d ≡ 1 (mod φ(n)) — that is, ${puzzle.e}·d mod ${puzzle.phi} = 1.`)
      return
    }
    api.log(`PRIVATE EXPONENT RECOVERED :: d = ${d}`, 'good')
    setStage(3)
  }

  const decrypt = () => {
    const d = parse(dInput) as bigint
    const plain = puzzle.cipher.map((c) => modPow(c, d, puzzle.n))
    const text = blocksToText(plain)
    setDecrypted(text)
    api.log(`decrypted blocks: ${plain.join(' ')}`, 'info')
    api.log(`→ ${text}`, 'good')
  }

  const stages = ['Factor n', 'Compute φ(n)', 'Invert e', 'Decrypt']

  return (
    <div className="stack">
      <Objective>
        You have the public key and the ciphertext. Recover the private exponent by factoring{' '}
        <strong>n</strong>, then decrypt the payload and transmit the code word.
      </Objective>

      <StageRail stages={stages} current={stage} />

      <div className="row wrap" style={{ gap: 20 }}>
        <Readout label="modulus n" value={puzzle.n.toString()} />
        <Readout label="public exponent e" value={puzzle.e.toString()} />
        <Readout label="blocks" value={puzzle.cipher.length} />
      </div>

      <div className="mono-block" style={{ borderLeftColor: 'var(--cyan)' }}>
        <span className="dim">ciphertext c = m^e mod n, one block per letter</span>
        <br />
        {puzzle.cipher.join('  ')}
      </div>

      {stage === 0 ? (
        <>
          <SectionHeading>step 1 — factor n into two primes</SectionHeading>
          <p className="dim" style={{ margin: 0, fontSize: 12 }}>
            Every step of RSA below depends on knowing p and q. This is the step that is supposed
            to be impossible — and would be, if n were 617 digits instead of {puzzle.n.toString().length}.
          </p>
          <div className="row wrap" style={{ alignItems: 'flex-end' }}>
            <div style={{ minWidth: 120 }}>
              <span className="field-label">p</span>
              <input className="input" value={pInput} onChange={(e) => setPInput(e.target.value)} />
            </div>
            <div style={{ minWidth: 120 }}>
              <span className="field-label">q</span>
              <input className="input" value={qInput} onChange={(e) => setQInput(e.target.value)} />
            </div>
            <button className="btn ghost" type="button" onClick={runTrialDivision}>
              run trial division
            </button>
            <button className="btn primary" type="button" onClick={submitFactors}>
              verify factors
            </button>
          </div>
          {factorCursor !== null ? (
            <p className="info" style={{ margin: 0, fontSize: 12 }}>
              Trial division found a factor at {factorCursor}. It tested every integer up to √n —
              about {Math.ceil(Math.sqrt(Number(puzzle.n)))} divisions. At 2048 bits that number has
              308 digits.
            </p>
          ) : null}
        </>
      ) : null}

      {stage === 1 ? (
        <>
          <SectionHeading>step 2 — Euler's totient</SectionHeading>
          <p className="dim" style={{ margin: 0, fontSize: 12 }}>
            φ(n) counts the integers below n that share no factor with it. For a product of two
            distinct primes this collapses to (p − 1)(q − 1).
          </p>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="grow">
              <span className="field-label">φ(n)</span>
              <input className="input" value={phiInput} onChange={(e) => setPhiInput(e.target.value)} />
            </div>
            <button className="btn primary" type="button" onClick={submitPhi}>
              verify
            </button>
          </div>
        </>
      ) : null}

      {stage === 2 ? (
        <>
          <SectionHeading>step 3 — the private exponent</SectionHeading>
          <p className="dim" style={{ margin: 0, fontSize: 12 }}>
            d is the modular multiplicative inverse of e mod φ(n): the number that satisfies e·d ≡ 1
            (mod φ(n)). Use the extended Euclidean algorithm, or the modmath tab of your toolkit —
            compute e⁻¹ mod φ(n).
          </p>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <div className="grow">
              <span className="field-label">d</span>
              <input className="input" value={dInput} onChange={(e) => setDInput(e.target.value)} />
            </div>
            <button className="btn primary" type="button" onClick={submitD}>
              verify
            </button>
          </div>
        </>
      ) : null}

      {stage === 3 ? (
        <>
          <SectionHeading>step 4 — decrypt</SectionHeading>
          <div className="mono-block">
            m = c^d mod n &nbsp;→&nbsp; m = c^{dInput} mod {puzzle.n.toString()}
          </div>
          <button className="btn primary" type="button" onClick={decrypt}>
            decrypt all blocks
          </button>
          {decrypted ? (
            <div className="mono-block" style={{ borderLeftColor: 'var(--green)', fontSize: 16 }}>
              {decrypted}
            </div>
          ) : null}
        </>
      ) : null}

      <Manual title="the whole of RSA, in six lines">
        <code className="codex-code">
          {`1. pick primes p, q
2. n = p·q                    ← public
3. φ(n) = (p−1)(q−1)          ← secret
4. pick e coprime to φ(n)     ← public
5. d = e⁻¹ mod φ(n)           ← private
6. encrypt c = m^e mod n, decrypt m = c^d mod n`}
        </code>
        <p>
          Everything an attacker needs is φ(n), and φ(n) needs p and q. Publishing n is safe only
          because nobody can pull p and q back out of it.
        </p>
        <p className="dim">
          Letters here are encoded one per block, A=1 through Z=26. Real RSA never does this — one
          block per letter means only 26 possible ciphertexts per position, so you could build a
          lookup table from the public key alone. Real implementations use OAEP padding to make
          identical plaintexts encrypt differently every time.
        </p>
      </Manual>

      <AnswerBox
        label="decrypted code word"
        answer={puzzle.code}
        onSolved={() => {
          api.log(`PRIVATE KEY BROKEN :: p=${puzzle.p} q=${puzzle.q} d=${puzzle.d}`, 'good')
          api.log('The security of RSA is the difficulty of one arithmetic problem. Nothing more.', 'dim')
          api.solve()
        }}
        onFailed={(value) => {
          api.aiSays('Do the arithmetic. It does not care how confident you feel.')
          api.fail(`REJECTED: "${value.toUpperCase()}".`)
        }}
      />
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L08',
  index: 9,
  codename: 'PRIME BREACH',
  title: 'A public key is a factoring problem in a nice coat',
  difficulty: 'BRUTAL',
  concepts: ['RSA', 'Prime factorisation', 'Modular arithmetic', 'Euler totient'],
  briefing: [
    'The inner control plane speaks RSA. Its public key is broadcast constantly.',
    'The legacy key was generated in a hurry with parameters small enough to break.',
    'Factor the modulus and the private key falls out of pure arithmetic.',
  ],
  aiIntro: [
    'This key was generated by a technician who did not read the standard.',
    'I have kept it in service deliberately.',
    'I wanted to know whether anyone would ever notice. Nobody has. Yet.',
  ],
  aiDefeat: 'You factored a five-digit number. Mine is six hundred and seventeen digits. Sleep on that.',
  tracePerSecond: 0.16,
  tools: ['math'],
  hints: [
    {
      cost: 6,
      text: 'n is a product of exactly two primes. Trial-divide by every prime up to √n — the button does it for you, but understand what it is doing.',
    },
    {
      cost: 8,
      text: 'φ(n) = (p − 1)(q − 1). That is the only formula you need for step two.',
    },
    {
      cost: 10,
      text: 'For d, use the modmath tab in your toolkit: set a = e, m = φ(n), and read a⁻¹ mod m.',
    },
    {
      cost: 12,
      text: 'Blocks decode as A=1, B=2 … Z=26, with 27 for a space.',
    },
  ],
  codex: [
    {
      id: 'codex-rsa',
      title: 'RSA',
      category: 'Modern Crypto',
      summary: 'Public-key encryption resting on the difficulty of factoring large semiprimes.',
      body: [
        'RSA (Rivest, Shamir, Adleman, 1977) was the first practical public-key system. Two keys: one you publish, one you never share. Anyone can encrypt to you; only you can decrypt.',
        '` n = p·q,  φ(n) = (p−1)(q−1),  d = e⁻¹ mod φ(n)\n` encrypt:  c = m^e mod n\n` decrypt:  m = c^d mod n',
        'It works because of Euler\'s theorem: m^φ(n) ≡ 1 (mod n) whenever m and n are coprime. Since e·d ≡ 1 (mod φ(n)), raising to e then d returns you to m.',
        'The security rests entirely on one asymmetry. Multiplying two 1024-bit primes takes microseconds. Recovering them from the product has no known efficient algorithm — the best general method, the general number field sieve, is sub-exponential but still hopeless at that size.',
        '> Nobody has proven factoring is hard. RSA rests on the fact that no one has managed to make it easy in fifty years of trying. That is an empirical claim, not a theorem.',
      ],
      realWorld:
        'The largest RSA modulus publicly factored is RSA-250 (829 bits), which took about 2700 core-years in 2020. 2048-bit keys remain the baseline — but a sufficiently large quantum computer running Shor\'s algorithm would break all of them, which is why post-quantum standards like ML-KEM are now being rolled out.',
    },
    {
      id: 'codex-modular',
      title: 'Modular arithmetic',
      category: 'Modern Crypto',
      summary: 'Clock arithmetic — and the reason public-key cryptography can exist at all.',
      body: [
        'Working "mod n" means keeping only the remainder after division by n. Addition, subtraction and multiplication all behave normally. Division does not exist; it is replaced by multiplication by a modular inverse.',
        'The inverse of a mod m is the number x with a·x ≡ 1 (mod m). It exists only when gcd(a, m) = 1, and the extended Euclidean algorithm finds it in a handful of steps.',
        'Modular exponentiation is fast even for enormous exponents, using square-and-multiply: to compute a^19, note 19 = 10011 in binary and square your way up, multiplying in a factor at each set bit. That is ~log₂(e) multiplications rather than e of them.',
        '> The asymmetry that makes public-key crypto work: a^b mod n is easy in one direction and, for the right groups, believed to be hard to reverse. Factoring is one such problem; the discrete logarithm is the other.',
      ],
      realWorld:
        'Every TLS handshake, SSH login, signed software update and cryptocurrency transaction runs modular exponentiation. It may be the single most-executed non-trivial mathematical operation on Earth.',
    },
  ],
  Component: Level08,
}

export default level

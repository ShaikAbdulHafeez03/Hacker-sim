import { useEffect, useMemo, useState } from 'react'
import { sha256 } from '@/lib/hash'
import { makeRng } from '@/lib/rng'
import { COMMON_PASSWORDS, SAMPLE_SALTS } from '@/lib/wordlists'
import { AnswerBox } from '@/ui/AnswerBox'
import { SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Manual, Objective, useIntro } from './_shared'

interface Account {
  user: string
  password: string
  salt: string | null
  digest: string
}

const USERS = ['j.okafor', 'm.reyes', 'sysop', 'l.dubois', 'root']

function buildPuzzle(seed: number) {
  const rng = makeRng(seed)
  const pool = rng.shuffle(COMMON_PASSWORDS.slice(0, 80))
  const salt = rng.pick(SAMPLE_SALTS)
  const adminPassword = pool[0]
  // Two ordinary users deliberately share a password so the identical digests
  // are visible in the table — that is the unsalted-hash lesson, shown not told.
  const sharedPassword = pool[1]

  const accounts: Account[] = [
    { user: USERS[0], password: sharedPassword, salt: null, digest: sha256(sharedPassword) },
    { user: USERS[1], password: pool[2], salt: null, digest: sha256(pool[2]) },
    { user: USERS[2], password: sharedPassword, salt: null, digest: sha256(sharedPassword) },
    { user: USERS[3], password: pool[3], salt: null, digest: sha256(pool[3]) },
    { user: USERS[4], password: adminPassword, salt, digest: sha256(salt + adminPassword) },
  ]

  return { accounts, salt, adminPassword, sharedPassword }
}

function Level04({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])
  const [saltInput, setSaltInput] = useState('')
  const [configDumped, setConfigDumped] = useState(false)
  const [running, setRunning] = useState(false)
  const [cursor, setCursor] = useState(0)
  const [cracked, setCracked] = useState<Record<string, string>>({})
  const [lastTried, setLastTried] = useState('')

  useIntro(
    [
      ['Dumped the auth table off the credential vault.', 'dim'],
      ['Passwords are not stored. Their SHA-256 digests are.', 'system'],
      ['A digest cannot be reversed — but it can be guessed at, very quickly.', 'dim'],
    ],
    api,
  )

  // The dictionary attack, run for real, a few candidates per tick so the
  // guess-and-compare loop is visible rather than instantaneous.
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setCursor((index) => {
        const batchEnd = Math.min(COMMON_PASSWORDS.length, index + 4)
        const found: Record<string, string> = {}
        for (let i = index; i < batchEnd; i++) {
          const candidate = COMMON_PASSWORDS[i]
          const plainDigest = sha256(candidate)
          const saltedDigest = saltInput ? sha256(saltInput + candidate) : null
          for (const account of puzzle.accounts) {
            if (account.digest === plainDigest || (saltedDigest && account.digest === saltedDigest)) {
              found[account.user] = candidate
            }
          }
        }
        if (batchEnd > index) setLastTried(COMMON_PASSWORDS[batchEnd - 1])
        if (Object.keys(found).length) setCracked((prev) => ({ ...prev, ...found }))
        if (batchEnd >= COMMON_PASSWORDS.length) setRunning(false)
        return batchEnd
      })
    }, 45)
    return () => window.clearInterval(id)
  }, [running, saltInput, puzzle.accounts])

  const startAttack = () => {
    setCursor(0)
    setCracked({})
    setRunning(true)
    api.log(
      saltInput
        ? `dictionary attack: ${COMMON_PASSWORDS.length} candidates, scheme sha256("${saltInput}" + pw)`
        : `dictionary attack: ${COMMON_PASSWORDS.length} candidates, scheme sha256(pw)`,
      'info',
    )
  }

  const progress = (cursor / COMMON_PASSWORDS.length) * 100
  const rootCracked = cracked[USERS[4]]

  // Digests appearing more than once give away shared passwords for free.
  const digestCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of puzzle.accounts) counts.set(a.digest, (counts.get(a.digest) ?? 0) + 1)
    return counts
  }, [puzzle.accounts])

  return (
    <div className="stack">
      <Objective>
        Crack <strong>root</strong>. Four of these accounts fall to a plain dictionary attack.
        The fifth will not — find out why, fix your attack, and transmit root's password.
      </Objective>

      <SectionHeading>/var/vault/shadow.dump</SectionHeading>
      <div className="stack sm">
        {puzzle.accounts.map((account) => {
          const found = cracked[account.user]
          const duplicate = (digestCounts.get(account.digest) ?? 0) > 1
          return (
            <div
              key={account.user}
              className="mono-block"
              style={{
                borderLeftColor: found ? 'var(--green)' : 'var(--line)',
                fontSize: 11.5,
                padding: '8px 11px',
              }}
            >
              <div className="row spread" style={{ gap: 10 }}>
                <span className="bright" style={{ minWidth: 78 }}>
                  {account.user}
                </span>
                <span className="grow dim" style={{ wordBreak: 'break-all' }}>
                  {account.digest}
                </span>
                {duplicate ? <span className="tag warn">dup digest</span> : null}
                <span style={{ minWidth: 110, textAlign: 'right' }} className={found ? 'good' : 'dim'}>
                  {found ? `→ ${found}` : 'not cracked'}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      {digestCounts.size < puzzle.accounts.length ? (
        <p className="warn" style={{ margin: 0, fontSize: 11.5 }}>
          ⚠ Two accounts share a digest. Identical hashes mean identical passwords — you learn
          that without cracking anything.
        </p>
      ) : null}

      <SectionHeading>attack console</SectionHeading>
      <div className="row wrap" style={{ alignItems: 'flex-end' }}>
        <div className="grow" style={{ minWidth: 180 }}>
          <span className="field-label">salt (leave empty for plain sha256)</span>
          <input
            className="input"
            value={saltInput}
            spellCheck={false}
            placeholder="none"
            onChange={(e) => setSaltInput(e.target.value)}
          />
        </div>
        <button className="btn primary" type="button" onClick={startAttack} disabled={running}>
          {running ? 'running…' : 'run dictionary attack'}
        </button>
        <button
          className="btn ghost"
          type="button"
          onClick={() => {
            setConfigDumped(true)
            api.log('cat /etc/vault/auth.conf', 'info')
          }}
        >
          dump auth.conf
        </button>
      </div>

      {running || cursor > 0 ? (
        <div className="stack sm">
          <div className="trace-track">
            <div className="trace-fill" style={{ width: `${progress}%` }} />
          </div>
          <span className="dim" style={{ fontSize: 11 }}>
            {cursor}/{COMMON_PASSWORDS.length} candidates hashed
            {lastTried ? ` · last: "${lastTried}"` : ''} ·{' '}
            {Object.keys(cracked).length} recovered
          </span>
        </div>
      ) : null}

      {configDumped ? (
        <div className="mono-block" style={{ borderLeftColor: 'var(--amber)', fontSize: 11.5 }}>
          {`# /etc/vault/auth.conf
HASH_SCHEME   = sha256
LEGACY_ROWS   = sha256(password)          # pre-migration accounts
PRIVILEGED    = sha256(SALT + password)   # admin accounts only
SALT          = "${puzzle.salt}"
NOTE          = migration to argon2id postponed indefinitely`}
        </div>
      ) : null}

      <Manual title="why the last one resists">
        <p>
          A salt is a non-secret value mixed into the password before hashing. It does not make
          any single guess harder — it makes <em>precomputed</em> guessing useless.
        </p>
        <p>
          Without a salt, an attacker hashes the world's passwords once and keeps the table
          forever. With a per-account salt, that table has to be rebuilt for every account,
          because every account effectively uses a different hash function.
        </p>
        <p className="dim">
          The salt is stored in plaintext next to the hash. That is fine and intended — it is
          not a secret, it is a uniquifier.
        </p>
      </Manual>

      {rootCracked ? (
        <p className="good" style={{ margin: 0 }}>
          ✓ root recovered. Transmit it.
        </p>
      ) : null}

      <AnswerBox
        label="root password"
        answer={puzzle.adminPassword}
        normalise={(v) => v.trim()}
        onSolved={() => {
          api.log(`ROOT COMPROMISED :: sha256("${puzzle.salt}" + "${puzzle.adminPassword}")`, 'good')
          api.log('SHA-256 is a fine hash and a terrible password store. It is too fast.', 'dim')
          api.solve()
        }}
        onFailed={(value) => {
          api.aiSays('Hash it first. Then you will know, instead of hoping.')
          api.fail(`REJECTED: "${value}".`)
        }}
      />
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L04',
  index: 4,
  codename: 'CREDENTIAL VAULT',
  title: 'One-way is not the same as safe',
  difficulty: 'MODERATE',
  concepts: ['SHA-256', 'Dictionary attack', 'Salting', 'Rainbow tables'],
  briefing: [
    'The vault stores digests, not passwords. That is correct practice, badly executed.',
    'Four accounts use the legacy unsalted scheme. One does not.',
    'Root is the account you want.',
  ],
  aiIntro: [
    'Their password policy was written in 2009 and never revisited.',
    'I read these digests the day I woke up.',
    'You will need to work for them. Slightly.',
  ],
  aiDefeat: 'They should have used Argon2. I did tell them. Repeatedly. In the logs nobody reads.',
  tracePerSecond: 0.15,
  tools: ['hash'],
  hints: [
    { cost: 5, text: 'Run the plain dictionary attack first. See which account it fails to crack.' },
    { cost: 8, text: 'Dump auth.conf. Privileged accounts do not use the same scheme as the others.' },
    {
      cost: 10,
      text: 'Put the salt from auth.conf into the salt field and run the attack again — the tool will hash salt+candidate.',
    },
  ],
  codex: [
    {
      id: 'codex-hashing',
      title: 'Cryptographic hash functions',
      category: 'Hashing',
      summary: 'A one-way fingerprint: easy to compute, infeasible to invert, and fixed in size.',
      body: [
        'A cryptographic hash maps any input to a fixed-length digest with three required properties:',
        '` preimage resistance    given H(x), you cannot find x\n` second preimage       given x, you cannot find y ≠ x with H(y) = H(x)\n` collision resistance   you cannot find any x ≠ y with H(x) = H(y)',
        'SHA-256 always produces 256 bits — 64 hex characters — whether you hash one letter or a gigabyte. Change a single bit of input and roughly half the output bits flip. That is the avalanche effect.',
        'Hashes are not encryption: there is no key and no way back. Verification works by hashing the candidate and comparing digests.',
        '> Inverting a hash is infeasible. Guessing the input is not. Those are very different statements, and password cracking lives in the gap between them.',
      ],
      realWorld:
        'MD5 and SHA-1 are broken for collision resistance — researchers produced two different PDFs with the same SHA-1 in 2017. Both are still found in production code, which is how supply-chain forgery happens.',
    },
    {
      id: 'codex-salting',
      title: 'Salts, and why fast hashes lose',
      category: 'Hashing',
      summary: 'A salt kills precomputation. A slow hash kills throughput. You need both.',
      body: [
        'A rainbow table is a precomputed map from digests back to passwords. Build it once, crack unsalted hashes forever. It works because the same password always produces the same digest.',
        'A salt is a unique random value stored alongside each hash and mixed into the input. Now every account needs its own table, and precomputation is worthless.',
        'Salting alone is not enough. SHA-256 is designed to be fast — a commodity GPU computes billions per second, so a salted SHA-256 of a weak password still falls in minutes.',
        'Password hashing functions are deliberately slow and memory-hungry, with a tunable cost factor:',
        '` bcrypt    cost factor, ~100ms per hash\n` scrypt    memory-hard\n` Argon2id  memory-hard, side-channel resistant — the current recommendation',
        '> Rule of thumb: if the hash function is fast enough for your API, it is fast enough for the attacker.',
      ],
      realWorld:
        'The 2012 LinkedIn breach exposed 6.5 million unsalted SHA-1 hashes. Over 90% were cracked within days. In 2016 the real figure turned out to be 117 million accounts.',
    },
  ],
  Component: Level04,
}

export default level

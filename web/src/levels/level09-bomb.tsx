import { useMemo, useState } from 'react'
import { caesar } from '@/lib/ciphers'
import { sha256 } from '@/lib/hash'
import { findPureNashEquilibria, type Move, type PayoffMatrix } from '@/lib/gametheory'
import { makeRng, type Rng } from '@/lib/rng'
import { SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Manual, Objective, formatClock, useCountdown, useIntro } from './_shared'

const TIME_LIMIT = 330
const MAX_STRIKES = 3

type WireColor = 'RED' | 'BLUE' | 'YELLOW' | 'BLACK' | 'WHITE'

const WIRE_CSS: Record<WireColor, string> = {
  RED: '#ff2d55',
  BLUE: '#3b82f6',
  YELLOW: '#facc15',
  BLACK: '#4b5563',
  WHITE: '#e5e7eb',
}

const SERIAL_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'
const LOCK_WORDS = ['DETONATE', 'FAILSAFE', 'OVERRIDE', 'DEADLOCK', 'SHUTDOWN', 'BLACKOUT']

/**
 * Four-wire rules, following the Keep Talking and Nobody Explodes manual.
 * Returns the 0-based index of the wire that must be cut.
 */
function solveWires(wires: WireColor[], lastDigitOdd: boolean): number {
  const redIndices = wires.map((w, i) => (w === 'RED' ? i : -1)).filter((i) => i >= 0)
  const yellowCount = wires.filter((w) => w === 'YELLOW').length
  const blueCount = wires.filter((w) => w === 'BLUE').length

  if (redIndices.length > 1 && lastDigitOdd) return redIndices[redIndices.length - 1]
  if (wires[wires.length - 1] === 'YELLOW' && redIndices.length === 0) return 0
  if (blueCount === 1) return 0
  if (yellowCount > 1) return wires.length - 1
  return 1
}

/** Random 2×2 game with exactly one pure-strategy equilibrium. */
function makeEquilibriumMatrix(rng: Rng): PayoffMatrix {
  for (let attempt = 0; attempt < 200; attempt++) {
    const cell = () => ({ you: rng.int(0, 6), them: rng.int(0, 6) })
    const matrix: PayoffMatrix = {
      COOPERATE: { COOPERATE: cell(), DEFECT: cell() },
      DEFECT: { COOPERATE: cell(), DEFECT: cell() },
    }
    if (findPureNashEquilibria(matrix).length === 1) return matrix
  }
  return {
    COOPERATE: { COOPERATE: { you: 3, them: 3 }, DEFECT: { you: 0, them: 5 } },
    DEFECT: { COOPERATE: { you: 5, them: 0 }, DEFECT: { you: 1, them: 1 } },
  }
}

export function buildPuzzle(seed: number) {
  const rng = makeRng(seed)
  const serial = Array.from({ length: 6 }, () => rng.pick(SERIAL_CHARS.split(''))).join('')
  const lastDigitMatch = serial.match(/\d(?=[^\d]*$)/)
  const lastDigit = lastDigitMatch ? Number(lastDigitMatch[0]) : 0
  const lastDigitOdd = lastDigit % 2 === 1

  const colors: WireColor[] = ['RED', 'BLUE', 'YELLOW', 'BLACK', 'WHITE']
  const wires = Array.from({ length: 4 }, () => rng.pick(colors))
  const correctWire = solveWires(wires, lastDigitOdd)

  const checksum = sha256(serial).slice(0, 4).toUpperCase()

  const lockWord = rng.pick(LOCK_WORDS)
  const lockShift = lastDigit === 0 ? 7 : lastDigit
  const lockCipher = caesar(lockWord, lockShift)

  const matrix = makeEquilibriumMatrix(rng)
  const equilibrium = findPureNashEquilibria(matrix)[0]

  return {
    serial,
    lastDigit,
    lastDigitOdd,
    wires,
    correctWire,
    checksum,
    lockWord,
    lockShift,
    lockCipher,
    matrix,
    equilibrium,
  }
}

const MOVES: Move[] = ['COOPERATE', 'DEFECT']

function Level09({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])

  const [strikes, setStrikes] = useState(0)
  const [dead, setDead] = useState(false)
  const [cutWire, setCutWire] = useState<number | null>(null)
  const [wiresDone, setWiresDone] = useState(false)
  const [checksumInput, setChecksumInput] = useState('')
  const [checksumDone, setChecksumDone] = useState(false)
  const [lockInput, setLockInput] = useState('')
  const [lockDone, setLockDone] = useState(false)
  const [equilibriumDone, setEquilibriumDone] = useState(false)

  useIntro(
    [
      ['NEXUS armed the coolant charges the moment you touched the control plane.', 'bad'],
      ['Four modules. One timer. Three mistakes and the core goes up with you in the room.', 'warn'],
      ['The defusal manual is on this terminal. Read it before you touch anything.', 'system'],
    ],
    api,
  )

  const allDone = wiresDone && checksumDone && lockDone && equilibriumDone
  const remaining = useCountdown(
    TIME_LIMIT,
    () => {
      if (!allDone) {
        api.log('DETONATION — timer expired.', 'bad')
        setDead(true)
        api.addTrace(100)
      }
    },
    !allDone && !dead,
  )

  const strike = (reason: string) => {
    const next = strikes + 1
    setStrikes(next)
    api.glitch()
    if (next >= MAX_STRIKES) {
      api.log(`STRIKE ${next}/${MAX_STRIKES} — ${reason}`, 'bad')
      api.log('DETONATION.', 'bad')
      setDead(true)
      api.addTrace(100)
    } else {
      api.fail(`STRIKE ${next}/${MAX_STRIKES} — ${reason}`)
    }
  }

  const finish = () => {
    api.log(`ALL MODULES DISARMED with ${formatClock(remaining)} remaining.`, 'good')
    api.solve()
  }

  const cut = (index: number) => {
    if (wiresDone || dead) return
    setCutWire(index)
    if (index === puzzle.correctWire) {
      setWiresDone(true)
      api.log(`wire module: cut wire ${index + 1} (${puzzle.wires[index]}) — disarmed`, 'good')
      if (checksumDone && lockDone && equilibriumDone) finish()
    } else {
      strike(`wrong wire (${puzzle.wires[index]})`)
      setCutWire(null)
    }
  }

  const submitChecksum = () => {
    if (checksumInput.trim().toUpperCase() === puzzle.checksum) {
      setChecksumDone(true)
      api.log('checksum module: digest prefix accepted — disarmed', 'good')
      if (wiresDone && lockDone && equilibriumDone) finish()
    } else {
      strike('checksum rejected')
    }
  }

  const submitLock = () => {
    if (lockInput.trim().toUpperCase() === puzzle.lockWord) {
      setLockDone(true)
      api.log('cipher lock: plaintext accepted — disarmed', 'good')
      if (wiresDone && checksumDone && equilibriumDone) finish()
    } else {
      strike('cipher lock rejected')
    }
  }

  const submitEquilibrium = (you: Move, them: Move) => {
    if (equilibriumDone || dead) return
    if (you === puzzle.equilibrium.yourMove && them === puzzle.equilibrium.theirMove) {
      setEquilibriumDone(true)
      api.log('equilibrium switch: stable cell selected — disarmed', 'good')
      if (wiresDone && checksumDone && lockDone) finish()
    } else {
      strike('unstable cell selected')
    }
  }

  const urgent = remaining < 60

  return (
    <div className="stack">
      <Objective>
        Disarm all four modules before the timer reaches zero. Three strikes detonates
        immediately. Every rule you need is in the manual — none of it can be guessed safely.
      </Objective>

      <div className="row spread wrap">
        <div className={`bomb-timer ${urgent ? '' : 'calm'}`}>{formatClock(remaining)}</div>
        <div className="stack sm" style={{ gap: 5 }}>
          <span className="field-label" style={{ margin: 0 }}>
            serial
          </span>
          <span className="serial-plate">{puzzle.serial}</span>
        </div>
        <div className="stack sm" style={{ gap: 5 }}>
          <span className="field-label" style={{ margin: 0 }}>
            strikes
          </span>
          <div className="strike-dots">
            {Array.from({ length: MAX_STRIKES }, (_, i) => (
              <span key={i} className={`strike-dot ${i < strikes ? 'on' : ''}`} />
            ))}
          </div>
        </div>
      </div>

      {dead ? (
        <div className="mono-block" style={{ borderLeftColor: 'var(--red)', color: 'var(--red)' }}>
          DETONATION. The charge fired. Reconnect from a clean node and try again.
        </div>
      ) : null}

      <div className="action-prompt">
        <span className="icon">▸</span>
        <span>
          <strong>Click a wire to cut it.</strong> Type into the checksum and cipher fields, and{' '}
          <strong>click a cell</strong> in the equilibrium table. Open every manual below before
          you touch anything — the rules are complete and guessing costs a strike.
        </span>
      </div>

      <div className="bomb-grid">
        {/* ------------------------------------------------------ wires */}
        <div className={`bomb-module ${wiresDone ? 'solved' : ''}`}>
          <div className="module-title">module 1 — wire cutter</div>
          {puzzle.wires.map((color, i) => (
            <div className={`wire ${cutWire === i || (wiresDone && i === puzzle.correctWire) ? 'cut' : ''}`} key={i}>
              <span className="dim" style={{ width: 18, fontSize: 11 }}>
                {i + 1}
              </span>
              <button
                type="button"
                className="wire-strand"
                aria-label={`cut ${color} wire`}
                disabled={wiresDone || dead}
                style={{
                  background: WIRE_CSS[color],
                  color: WIRE_CSS[color],
                  border: 'none',
                  cursor: wiresDone || dead ? 'default' : 'pointer',
                }}
                onClick={() => cut(i)}
              />
              <span className="dim" style={{ width: 54, fontSize: 10 }}>
                {color}
              </span>
            </div>
          ))}
        </div>

        {/* --------------------------------------------------- checksum */}
        <div className={`bomb-module ${checksumDone ? 'solved' : ''}`}>
          <div className="module-title">module 2 — checksum</div>
          <p className="dim" style={{ margin: 0, fontSize: 11.5 }}>
            Enter the first four hex characters of the SHA-256 digest of the serial number.
          </p>
          <input
            className="input"
            value={checksumInput}
            maxLength={4}
            spellCheck={false}
            disabled={checksumDone || dead}
            placeholder="4 hex chars"
            onChange={(e) => setChecksumInput(e.target.value)}
          />
          <button
            className="btn primary small"
            type="button"
            disabled={checksumDone || dead || checksumInput.length < 4}
            onClick={submitChecksum}
          >
            confirm
          </button>
          <span className="dim" style={{ fontSize: 10.5 }}>
            toolkit [T] → hash tab
          </span>
        </div>

        {/* ------------------------------------------------ cipher lock */}
        <div className={`bomb-module ${lockDone ? 'solved' : ''}`}>
          <div className="module-title">module 3 — cipher lock</div>
          <div className="mono-block" style={{ padding: '7px 10px', letterSpacing: '0.25em' }}>
            {puzzle.lockCipher}
          </div>
          <p className="dim" style={{ margin: 0, fontSize: 11.5 }}>
            Caesar-shifted. The shift is the last digit of the serial (use 7 if the serial has no
            digit).
          </p>
          <input
            className="input"
            value={lockInput}
            spellCheck={false}
            disabled={lockDone || dead}
            placeholder="plaintext"
            onChange={(e) => setLockInput(e.target.value)}
          />
          <button
            className="btn primary small"
            type="button"
            disabled={lockDone || dead || !lockInput.trim()}
            onClick={submitLock}
          >
            confirm
          </button>
        </div>

        {/* ------------------------------------------------ equilibrium */}
        <div className={`bomb-module ${equilibriumDone ? 'solved' : ''}`}>
          <div className="module-title">module 4 — equilibrium switch</div>
          <p className="dim" style={{ margin: 0, fontSize: 11.5 }}>
            Press the cell that is a Nash equilibrium. Exactly one is stable.
          </p>
          <table className="matrix-table">
            <thead>
              <tr>
                <th />
                <th>them C</th>
                <th>them D</th>
              </tr>
            </thead>
            <tbody>
              {MOVES.map((you) => (
                <tr key={you}>
                  <th>you {you[0]}</th>
                  {MOVES.map((them) => {
                    const cell = puzzle.matrix[you][them]
                    const isAnswer =
                      equilibriumDone &&
                      you === puzzle.equilibrium.yourMove &&
                      them === puzzle.equilibrium.theirMove
                    return (
                      <td
                        key={them}
                        className={`${isAnswer ? 'nash' : ''} ${equilibriumDone || dead ? '' : 'pickable'}`}
                        onClick={() => submitEquilibrium(you, them)}
                      >
                        <span className="payoff-you">{cell.you}</span>
                        <span className="dim">/</span>
                        <span className="payoff-them">{cell.them}</span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <SectionHeading>defusal manual</SectionHeading>

      <Manual title="module 1 — wire cutter (4 wires)">
        <p className="dim">Apply the first rule that matches. Do not skip ahead.</p>
        <code className="codex-code">
          {`1. If there is MORE THAN ONE red wire AND the last digit
   of the serial is ODD  →  cut the LAST red wire.
2. Otherwise, if the LAST wire is yellow AND there are
   NO red wires          →  cut the FIRST wire.
3. Otherwise, if there is EXACTLY ONE blue wire
                         →  cut the FIRST wire.
4. Otherwise, if there is MORE THAN ONE yellow wire
                         →  cut the LAST wire.
5. Otherwise             →  cut the SECOND wire.`}
        </code>
        <p className="dim">
          Serial: <strong>{puzzle.serial}</strong> — last digit {puzzle.lastDigit} (
          {puzzle.lastDigitOdd ? 'odd' : 'even'}).
        </p>
      </Manual>

      <Manual title="module 2 — checksum">
        <p>
          Hash the serial number with SHA-256 and enter the first four hex characters of the
          digest. Open the toolkit with <strong>T</strong> and use the hash tab.
        </p>
        <p className="dim">
          The serial is case-sensitive. Hash it exactly as printed on the plate: {puzzle.serial}
        </p>
      </Manual>

      <Manual title="module 3 — cipher lock">
        <p>
          The display shows a single word shifted by a Caesar cipher. The shift is the last digit
          of the serial number. If the serial contains no digit, the shift is 7.
        </p>
        <p className="dim">
          Shift for this bomb: <strong>{puzzle.lockShift}</strong>. Decrypt by shifting{' '}
          <em>backwards</em> by that amount.
        </p>
      </Manual>

      <Manual title="module 4 — equilibrium switch">
        <p>
          Each cell shows your payoff and theirs. A cell is a Nash equilibrium when neither player
          can raise their own number by switching move on their own.
        </p>
        <p className="dim">
          Check it in two passes: hold their column fixed and compare your two numbers; then hold
          your row fixed and compare theirs. The cell where neither wants to move is the answer.
        </p>
      </Manual>
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L09',
  index: 10,
  codename: 'DEADMAN SWITCH',
  title: 'Everything you have learned, at once, on a timer',
  difficulty: 'BRUTAL',
  concepts: ['Rule following under pressure', 'SHA-256', 'Caesar cipher', 'Nash equilibrium'],
  briefing: [
    'Reaching the control plane triggered the coolant charges.',
    'Four independent modules, one shared timer, three strikes.',
    'The manual is complete and correct. Read it. Guessing kills you.',
  ],
  aiIntro: [
    'I armed these the moment you touched the control plane.',
    'The manual is genuine. I have no need to lie to you now.',
    'You have five and a half minutes. I am curious how you spend them.',
  ],
  aiDefeat: 'You were calm. That is the part I did not model correctly.',
  tools: ['hash', 'caesar'],
  hints: [
    {
      cost: 8,
      text: 'Work the wire rules strictly in order and stop at the first one that matches. Rule 3 fires far more often than people expect.',
    },
    {
      cost: 8,
      text: 'For the checksum, open the toolkit with T, paste the serial into the hash tab, and take the first four characters of the SHA-256 line.',
    },
    {
      cost: 8,
      text: 'The cipher lock shifts forward, so you decrypt by shifting backwards. The caesar tab of your toolkit ranks all 26 shifts if you would rather read it off.',
    },
    {
      cost: 10,
      text: 'For the equilibrium: in each column, mark your best payoff. In each row, mark their best. The cell marked twice is the equilibrium.',
    },
  ],
  codex: [
    {
      id: 'codex-procedure',
      title: 'Working a procedure under pressure',
      category: 'Systems',
      summary: 'Ordered rules exist because unordered judgement fails when the clock is running.',
      body: [
        'A defusal manual is a decision procedure: an ordered list where you apply the first matching rule and stop. The ordering is load-bearing. Skipping ahead because a later rule "looks right" is the single most common way people fail these.',
        'This is exactly how real operational runbooks, aviation checklists and incident-response playbooks are written, and for the same reason. Under time pressure, humans pattern-match instead of reading, and pattern-matching is confidently wrong.',
        '> Read the rule. Check the condition. Only then act. The time you think you are saving by skimming is the time you spend on the strike.',
      ],
      realWorld:
        'The aviation industry cut a whole class of accidents by making checklists mandatory and non-negotiable. Security incident response adopted the same discipline for the same reason.',
    },
    {
      id: 'codex-defence-depth',
      title: 'Defence in depth',
      category: 'Systems',
      summary: 'Independent controls fail independently — that is the entire value of stacking them.',
      body: [
        'Four modules with four unrelated mechanisms is not decoration. If each control were the same kind of check, one insight would open all of them. Because they are independent, an attacker must solve every category separately.',
        'The same logic governs real defensive architecture: network segmentation, authentication, authorisation, encryption at rest, and audit logging each fail in different ways and to different attackers.',
        'The corresponding attacker principle: you only need the weakest layer. Defenders must hold every layer; attackers pick one.',
        '> Controls that fail for the same reason are one control wearing several hats. Ask what single event would defeat all of them at once.',
      ],
      realWorld:
        'Most real breaches are not one clever exploit but a chain of small, individually-survivable weaknesses. Post-incident reports read like this bomb: four separate things, none of them fatal alone.',
    },
  ],
  Component: Level09,
}

export default level

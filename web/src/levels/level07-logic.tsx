import { useMemo, useState } from 'react'
import { makeRng } from '@/lib/rng'
import { SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Manual, Objective, StageRail, useIntro } from './_shared'

type GateOp = 'AND' | 'OR' | 'XOR' | 'NOT' | 'NAND'

interface Gate {
  id: string
  op: GateOp
  inputs: string[]
  label: string
}

interface Circuit {
  inputs: string[]
  gates: Gate[]
  output: string
  maxHigh: number
  description: string
}

/**
 * Hand-authored circuits rather than generated ones — every variant is checked
 * to have a solution within the IDS threshold.
 */
export const CIRCUITS: Circuit[] = [
  {
    inputs: ['A', 'B', 'C', 'D', 'E'],
    gates: [
      { id: 'g1', op: 'XOR', inputs: ['A', 'B'], label: 'A ⊕ B' },
      { id: 'g2', op: 'AND', inputs: ['C', 'D'], label: 'C ∧ D' },
      { id: 'g3', op: 'NOT', inputs: ['E'], label: '¬E' },
      { id: 'g4', op: 'OR', inputs: ['g1', 'g2'], label: 'g1 ∨ g2' },
      { id: 'out', op: 'AND', inputs: ['g4', 'g3'], label: 'g4 ∧ g3' },
    ],
    output: 'out',
    maxHigh: 2,
    description: 'GRANT = ((A ⊕ B) ∨ (C ∧ D)) ∧ ¬E',
  },
  {
    inputs: ['A', 'B', 'C', 'D', 'E'],
    gates: [
      { id: 'g1', op: 'AND', inputs: ['A', 'B'], label: 'A ∧ B' },
      { id: 'g2', op: 'OR', inputs: ['C', 'D'], label: 'C ∨ D' },
      { id: 'g3', op: 'XOR', inputs: ['g1', 'g2'], label: 'g1 ⊕ g2' },
      { id: 'g4', op: 'NOT', inputs: ['E'], label: '¬E' },
      { id: 'out', op: 'AND', inputs: ['g3', 'g4'], label: 'g3 ∧ g4' },
    ],
    output: 'out',
    maxHigh: 2,
    description: 'GRANT = ((A ∧ B) ⊕ (C ∨ D)) ∧ ¬E',
  },
  {
    inputs: ['A', 'B', 'C', 'D', 'E'],
    gates: [
      { id: 'g1', op: 'NAND', inputs: ['A', 'B'], label: 'A ⊼ B' },
      { id: 'g2', op: 'XOR', inputs: ['C', 'D'], label: 'C ⊕ D' },
      { id: 'g3', op: 'NOT', inputs: ['E'], label: '¬E' },
      { id: 'g4', op: 'AND', inputs: ['g1', 'g2'], label: 'g1 ∧ g2' },
      { id: 'out', op: 'AND', inputs: ['g4', 'g3'], label: 'g4 ∧ g3' },
    ],
    output: 'out',
    maxHigh: 2,
    description: 'GRANT = ((A ⊼ B) ∧ (C ⊕ D)) ∧ ¬E',
  },
]

export function evaluate(circuit: Circuit, state: Record<string, boolean>): Record<string, boolean> {
  const values: Record<string, boolean> = { ...state }
  for (const gate of circuit.gates) {
    const [x, y] = gate.inputs.map((id) => values[id] ?? false)
    switch (gate.op) {
      case 'AND':
        values[gate.id] = x && y
        break
      case 'OR':
        values[gate.id] = x || y
        break
      case 'XOR':
        values[gate.id] = x !== y
        break
      case 'NAND':
        values[gate.id] = !(x && y)
        break
      case 'NOT':
        values[gate.id] = !x
        break
    }
  }
  return values
}

const BYPASS_OPTIONS = [
  {
    id: 'quote-or',
    payload: `' OR '1'='1`,
    correct: true,
    why: 'Closes the string, then ORs in a condition that is true for every row. The AND clause no longer constrains anything.',
  },
  {
    id: 'admin',
    payload: `admin`,
    correct: false,
    why: 'A valid username, which still has to survive the password check. It changes nothing about the logic.',
  },
  {
    id: 'empty',
    payload: `''`,
    correct: false,
    why: 'Matches no user. The query is well-formed and returns nothing.',
  },
  {
    id: 'and-false',
    payload: `' AND '1'='2`,
    correct: false,
    why: 'Syntactically the same trick, but ANDs in a false condition — it guarantees zero rows instead of all of them.',
  },
]

function Level07({ api, seed }: LevelProps) {
  const circuit = useMemo(() => {
    const rng = makeRng(seed)
    return CIRCUITS[rng.int(0, CIRCUITS.length - 1)]
  }, [seed])

  const [stage, setStage] = useState(0)
  const [state, setState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(circuit.inputs.map((i) => [i, false])),
  )
  const [picked, setPicked] = useState<string | null>(null)

  useIntro(
    [
      ['Behind the credential vault sits the rule engine.', 'dim'],
      ['It grants access when a boolean expression evaluates true.', 'system'],
      ['It also counts how many signals you raise. Raise too many and it screams.', 'warn'],
    ],
    api,
  )

  const values = evaluate(circuit, state)
  const highCount = circuit.inputs.filter((i) => state[i]).length
  const granted = values[circuit.output]
  const withinBudget = highCount <= circuit.maxHigh

  const toggle = (id: string) => setState((s) => ({ ...s, [id]: !s[id] }))

  const submitCircuit = () => {
    if (!granted) {
      api.fail('GRANT is still 0. The rule engine denies access.')
      return
    }
    if (!withinBudget) {
      api.aiSays('You brute-forced it. The intrusion detector logged every signal you raised.')
      api.fail(`Intrusion detector tripped — ${highCount} signals high, limit is ${circuit.maxHigh}.`)
      return
    }
    api.log(`GRANT=1 with ${highCount} signal(s) raised. Rule engine satisfied.`, 'good')
    setStage(1)
  }

  const submitBypass = () => {
    const option = BYPASS_OPTIONS.find((o) => o.id === picked)
    if (!option?.correct) {
      api.aiSays('You do not understand what you are attacking. Read the query again.')
      api.fail('Session token rejected.')
      return
    }
    api.log(`WHERE user = '' OR '1'='1' AND active = 1  →  tautology, all rows match`, 'good')
    api.log('The input was treated as code because it was concatenated into the query.', 'dim')
    api.solve()
  }

  return (
    <div className="stack">
      <Objective>
        Two locks. Drive <strong>GRANT</strong> to 1 while raising at most{' '}
        <strong>{circuit.maxHigh}</strong> input signals, then defeat the session check.
      </Objective>

      <StageRail stages={['Satisfy the rule engine', 'Defeat the session check']} current={stage} />

      {stage === 0 ? (
        <>
          <SectionHeading>rule engine</SectionHeading>
          <div className="mono-block" style={{ borderLeftColor: 'var(--cyan)' }}>
            {circuit.description}
          </div>

          <div className="row wrap" style={{ gap: 8 }}>
            {circuit.inputs.map((input) => (
              <button
                key={input}
                type="button"
                className={`btn ${state[input] ? 'primary' : 'ghost'}`}
                style={{ minWidth: 74 }}
                onClick={() => toggle(input)}
              >
                {input} = {state[input] ? '1' : '0'}
              </button>
            ))}
          </div>

          <div className="row wrap">
            <span className={`tag ${withinBudget ? 'accent' : ''}`} style={!withinBudget ? { color: 'var(--red)', borderColor: 'var(--red)' } : undefined}>
              signals high: {highCount}/{circuit.maxHigh}
            </span>
            <span className="tag" style={{ color: granted ? 'var(--green)' : 'var(--red)' }}>
              GRANT = {granted ? '1' : '0'}
            </span>
          </div>

          <SectionHeading>signal trace</SectionHeading>
          <div className="stack sm">
            {circuit.gates.map((gate) => (
              <div className="row" key={gate.id} style={{ fontSize: 12 }}>
                <span className="dim" style={{ width: 44 }}>
                  {gate.id}
                </span>
                <span style={{ width: 96 }} className="bright">
                  {gate.label}
                </span>
                <span className="dim grow">
                  {gate.inputs.map((i) => `${i}=${values[i] ? 1 : 0}`).join('  ')}
                </span>
                <span className={values[gate.id] ? 'good' : 'dim'} style={{ width: 30, textAlign: 'right' }}>
                  {values[gate.id] ? '1' : '0'}
                </span>
              </div>
            ))}
          </div>

          <Manual title="reading a gate network backwards">
            <p>
              Do not guess at the inputs — work backwards from the output. GRANT is an AND, so
              every one of its inputs must be 1. Push that requirement back through each gate until
              you reach the raw signals.
            </p>
            <p>
              A NOT gate on E means E must be 0, which costs nothing. An XOR needs its two inputs to
              differ, which costs exactly one signal. An AND needs both, which costs two. The
              cheapest path through the network is the one that survives the intrusion detector.
            </p>
          </Manual>

          <button className="btn primary" type="button" onClick={submitCircuit}>
            submit signal configuration
          </button>
        </>
      ) : (
        <>
          <SectionHeading>session check</SectionHeading>
          <p className="dim" style={{ margin: 0 }}>
            The rule engine passed you to a legacy session service. It builds its lookup by pasting
            your username straight into the query text:
          </p>
          <div className="mono-block" style={{ borderLeftColor: 'var(--amber)' }}>
            {`query = "SELECT * FROM ops WHERE user = '" + input + "' AND active = 1"`}
          </div>
          <p className="dim" style={{ margin: 0 }}>
            Pick the input that makes the WHERE clause true for every row in the table.
          </p>

          <div className="stack sm">
            {BYPASS_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`option-card ${picked === option.id ? 'chosen' : ''}`}
                onClick={() => setPicked(option.id)}
              >
                <div className="row spread" style={{ gap: 10 }}>
                  <span className="mono-block grow" style={{ margin: 0, padding: '6px 9px' }}>
                    {option.payload}
                  </span>
                  {picked === option.id ? (
                    <span className="press-cue">selected</span>
                  ) : (
                    <span className="tag">choose</span>
                  )}
                </div>
                {picked === option.id ? <span className="dim">{option.why}</span> : null}
              </button>
            ))}
          </div>

          <Manual title="the fix, which is the actual lesson">
            <p>
              This works because the input was <em>concatenated</em> into the query string, so the
              database could not tell data from instructions. Escaping quotes is a patch on a
              broken design and it loses eventually.
            </p>
            <p>
              The correct fix is a parameterised query, where the query text is fixed and the value
              is sent separately. The database never parses your input as SQL:
            </p>
            <code className="codex-code">
              {`cursor.execute("SELECT * FROM ops WHERE user = ? AND active = 1", (username,))`}
            </code>
            <p className="dim">
              Every ORM does this by default. Injection today almost always means someone reached
              past the ORM to build a string by hand.
            </p>
          </Manual>

          <button className="btn primary" type="button" disabled={!picked} onClick={submitBypass}>
            submit session token
          </button>
        </>
      )}
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L07',
  index: 8,
  codename: 'GATE LOGIC',
  title: 'Every access decision is one boolean',
  difficulty: 'HARD',
  concepts: ['Boolean algebra', 'Logic gates', 'Constraint solving', 'Injection & parameterisation'],
  briefing: [
    'The rule engine is the last thing between you and the internal network.',
    'It is a pure boolean expression — no cryptography, just logic.',
    'It is also watching how noisy you are while you solve it.',
  ],
  aiIntro: [
    'This lock has no secret. Every wire is visible.',
    'I still expect you to fail at it, because logic is not intuition.',
    'And I am counting every signal you raise.',
  ],
  aiDefeat: 'You solved a five-gate network. I evaluate ninety billion of those per second. But well done.',
  tracePerSecond: 0.2,
  hints: [
    {
      cost: 6,
      text: 'The final gate is AND, so both of its inputs must be 1. Work backwards from there instead of toggling at random.',
    },
    {
      cost: 8,
      text: 'The ¬E branch is free — leaving E at 0 already satisfies it and costs no signal budget.',
    },
    {
      cost: 10,
      text: 'XOR is satisfied by exactly one high input. That is cheaper than AND, which needs two. Prefer the XOR branch.',
    },
    {
      cost: 8,
      text: 'For the session check: you need the WHERE clause to be true regardless of the row. Which option closes the quote and ORs in something that is always true?',
    },
  ],
  codex: [
    {
      id: 'codex-boolean',
      title: 'Boolean algebra and gate networks',
      category: 'Systems',
      summary: 'Every access decision, permission check and firewall rule reduces to one bit.',
      body: [
        'The complete set of two-input operations you will ever need:',
        '` AND   1 only when both inputs are 1\n` OR    1 when at least one is 1\n` XOR   1 when the inputs differ\n` NOT   inverts a single input\n` NAND  NOT(AND) — functionally complete on its own',
        'NAND is universal: every other gate can be built from NAND alone, which is why chip fabrication cares about it so much.',
        'Two identities do most of the work when you reason backwards through a network — De Morgan\'s laws:',
        '` ¬(A ∧ B) = ¬A ∨ ¬B\n` ¬(A ∨ B) = ¬A ∧ ¬B',
        '> Solving a network by trying all input combinations is 2^n work. Solving it by propagating requirements backwards from the output is usually linear. That difference is the whole field of constraint solving.',
      ],
      realWorld:
        'SAT solvers do exactly this at enormous scale — they are used to verify CPU designs, plan package dependency upgrades, and find exploitable states in binaries.',
    },
    {
      id: 'codex-injection',
      title: 'Injection, and why parameterisation fixes it',
      category: 'Systems',
      summary: 'Injection happens when data crosses the line into being interpreted as code.',
      body: [
        'When a program builds a query by gluing user input into a command string, the parser downstream has no way to tell which characters came from the developer and which came from the attacker. Anything that changes the structure of the statement is now under the attacker\'s control.',
        'The classic tell is a tautology — a condition that is true regardless of the data, such as OR 1=1, which neutralises every filter it is ORed with.',
        'The fix is not escaping, blocklists, or stripping quotes. It is separating the code from the data so they never share a parser:',
        '` BAD   "SELECT * FROM t WHERE u = \'" + name + "\'"\n` GOOD  execute("SELECT * FROM t WHERE u = ?", (name,))',
        'The same shape of bug appears far outside SQL: OS command injection, LDAP injection, XPath injection, template injection, and prompt injection against language models. The underlying mistake is identical every time.',
        '> Ask of any interpreter: can attacker-supplied data change the structure of what gets executed, or only the values inside it? Only the second one is safe.',
      ],
      realWorld:
        'Injection has been on the OWASP Top 10 since the list was created in 2003. It is a solved problem with a known fix, and it still ships, because string concatenation is easier to type.',
    },
  ],
  Component: Level07,
}

export default level

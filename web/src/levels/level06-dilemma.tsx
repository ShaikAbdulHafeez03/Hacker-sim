import { useMemo, useState } from 'react'
import {
  PRISONERS_DILEMMA,
  STRATEGIES,
  findPureNashEquilibria,
  scoreRound,
  type Move,
  type RoundResult,
  type Strategy,
} from '@/lib/gametheory'
import { makeRng } from '@/lib/rng'
import { SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Manual, Objective, StageRail, useIntro } from './_shared'

const MOVES: Move[] = ['COOPERATE', 'DEFECT']
const ROUNDS_PER_OPPONENT = 10
const SCORE_TARGET = 62

/** Identifiable strategies only — CHAOS is excluded so stage 3 stays fair. */
const OPPONENT_POOL = [
  'titForTat',
  'alwaysDefect',
  'grudger',
  'pavlov',
  'titForTwoTats',
  'suspicious',
  'alwaysCooperate',
]

const MIRROR_NAMES = ['MIRROR-α', 'MIRROR-β', 'MIRROR-γ']

function buildPuzzle(seed: number) {
  const rng = makeRng(seed)
  const chosen = rng.shuffle(OPPONENT_POOL).slice(0, 3)
  // Always include one pure defector so blind cooperation cannot clear the target.
  if (!chosen.includes('alwaysDefect')) chosen[2] = 'alwaysDefect'
  return {
    opponents: chosen.map((id) => STRATEGIES[id]),
    rand: () => rng.next(),
  }
}

function Level06({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])
  const nash = useMemo(() => findPureNashEquilibria(PRISONERS_DILEMMA), [])

  const [stage, setStage] = useState(0)
  const [nashPicked, setNashPicked] = useState<string | null>(null)
  const [opponentIndex, setOpponentIndex] = useState(0)
  const [playerHistory, setPlayerHistory] = useState<RoundResult[]>([])
  const [oppHistory, setOppHistory] = useState<RoundResult[]>([])
  const [totalScore, setTotalScore] = useState(0)
  const [guesses, setGuesses] = useState<string[]>(['', '', ''])

  useIntro(
    [
      ['NEXUS has spawned three partial copies of itself.', 'dim'],
      ['Each one negotiates. Each one uses a different fixed policy.', 'system'],
      ['Cooperate and you both gain. Betray and you gain more — unless they do it too.', 'dim'],
    ],
    api,
  )

  const opponent: Strategy = puzzle.opponents[opponentIndex]

  /* ------------------------------------------------- stage 1: find the nash */

  const pickCell = (you: Move, them: Move) => {
    const key = `${you}/${them}`
    setNashPicked(key)
    const correct = nash.some((n) => n.yourMove === you && n.theirMove === them)
    if (correct) {
      api.log('Nash equilibrium identified: mutual defection.', 'good')
      api.aiSays('Correct. The rational outcome is the one where we both lose.')
      setStage(1)
    } else {
      api.fail('That cell is not stable — one of us would switch and do better.')
    }
  }

  /* ---------------------------------------------- stage 2: play the matches */

  const playMove = (playerMove: Move) => {
    const oppMove = opponent.play(oppHistory, puzzle.rand)
    const payoff = scoreRound(PRISONERS_DILEMMA, playerMove, oppMove)
    const round = playerHistory.length + 1

    const nextPlayer: RoundResult[] = [
      ...playerHistory,
      { round, yourMove: playerMove, theirMove: oppMove, yourScore: payoff.you, theirScore: payoff.them },
    ]
    setPlayerHistory(nextPlayer)
    setOppHistory([
      ...oppHistory,
      { round, yourMove: oppMove, theirMove: playerMove, yourScore: payoff.them, theirScore: payoff.you },
    ])
    setTotalScore((s) => s + payoff.you)

    if (nextPlayer.length >= ROUNDS_PER_OPPONENT) {
      const mine = nextPlayer.reduce((acc, r) => acc + r.yourScore, 0)
      const theirs = nextPlayer.reduce((acc, r) => acc + r.theirScore, 0)
      api.log(`${MIRROR_NAMES[opponentIndex]} match over — you ${mine}, mirror ${theirs}`, 'info')

      if (opponentIndex >= puzzle.opponents.length - 1) {
        setStage(2)
      } else {
        setOpponentIndex(opponentIndex + 1)
        setPlayerHistory([])
        setOppHistory([])
      }
    }
  }

  /* ------------------------------------------- stage 3: identify strategies */

  const submitGuesses = () => {
    const allCorrect = puzzle.opponents.every((opp, i) => guesses[i] === opp.id)
    if (!allCorrect) {
      api.aiSays('You played them without ever understanding them. That is not a win.')
      api.fail('Strategy identification incorrect on at least one mirror.')
      return
    }
    if (totalScore < SCORE_TARGET) {
      api.aiSays(
        `You read them correctly and still scored ${totalScore}. Knowing the answer is not the same as acting on it.`,
      )
      api.fail(`Score ${totalScore} is below the ${SCORE_TARGET} threshold. Restart the negotiation.`)
      setStage(1)
      setOpponentIndex(0)
      setPlayerHistory([])
      setOppHistory([])
      setTotalScore(0)
      return
    }
    api.log(`NEGOTIATION CLEARED :: ${totalScore}/${SCORE_TARGET}`, 'good')
    api.solve()
  }

  const stageNames = ['Find the equilibrium', 'Out-negotiate the mirrors', 'Name their policies']

  return (
    <div className="stack">
      <Objective>
        Three mirrors, {ROUNDS_PER_OPPONENT} rounds each. Score at least{' '}
        <strong>{SCORE_TARGET}</strong> points total, then correctly name the policy each mirror
        was running.
      </Objective>

      <StageRail stages={stageNames} current={stage} />

      <SectionHeading>payoff matrix — your score / their score</SectionHeading>
      <table className="matrix-table">
        <thead>
          <tr>
            <th />
            <th>they cooperate</th>
            <th>they defect</th>
          </tr>
        </thead>
        <tbody>
          {MOVES.map((you) => (
            <tr key={you}>
              <th>you {you.toLowerCase()}</th>
              {MOVES.map((them) => {
                const cell = PRISONERS_DILEMMA[you][them]
                const key = `${you}/${them}`
                const isNash = nash.some((n) => n.yourMove === you && n.theirMove === them)
                return (
                  <td
                    key={them}
                    className={`${stage > 0 && isNash ? 'nash' : ''} ${stage === 0 ? 'pickable' : ''}`}
                    onClick={stage === 0 ? () => pickCell(you, them) : undefined}
                  >
                    <span className="payoff-you">{cell.you}</span>
                    <span className="dim"> / </span>
                    <span className="payoff-them">{cell.them}</span>
                    {nashPicked === key && stage === 0 ? <div className="bad">✗</div> : null}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {stage === 0 ? (
        <div className="action-prompt">
          <span className="icon">▸</span>
          <span>
            <strong>Click a cell in the table above.</strong> Pick the one that is a Nash
            equilibrium — the outcome where neither side can improve its own score by changing its
            move alone.
          </span>
        </div>
      ) : null}

      <Manual title="what a Nash equilibrium is">
        <p>
          A cell is a Nash equilibrium if neither player regrets their move given what the other
          did. Check it mechanically: hold their move fixed and ask whether you could score higher
          by switching. Then hold yours fixed and ask the same of them.
        </p>
        <p>
          In the one-shot prisoner's dilemma, defection strictly dominates: whatever they do, you
          score more by defecting. So both defect and both get 1, even though both cooperating
          would have paid 3 each. That gap between the equilibrium and the best collective outcome
          is the entire point of the dilemma.
        </p>
      </Manual>

      {stage === 1 ? (
        <>
          <SectionHeading>
            negotiating with {MIRROR_NAMES[opponentIndex]} — round{' '}
            {Math.min(playerHistory.length + 1, ROUNDS_PER_OPPONENT)}/{ROUNDS_PER_OPPONENT}
          </SectionHeading>

          <div className="row wrap">
            <span className="tag accent">running total {totalScore}</span>
            <span className="tag">target {SCORE_TARGET}</span>
            <span className="tag">
              mirror {opponentIndex + 1}/{puzzle.opponents.length}
            </span>
          </div>

          <div className="row">
            <button className="btn primary grow" type="button" onClick={() => playMove('COOPERATE')}>
              cooperate
            </button>
            <button className="btn danger grow" type="button" onClick={() => playMove('DEFECT')}>
              defect
            </button>
          </div>

          <div className="stack sm">
            {playerHistory.map((r) => (
              <div className="row" key={r.round} style={{ fontSize: 12 }}>
                <span className="dim" style={{ width: 30 }}>
                  {r.round}
                </span>
                <span className={r.yourMove === 'DEFECT' ? 'bad' : 'good'} style={{ width: 110 }}>
                  you {r.yourMove.toLowerCase()}
                </span>
                <span
                  className={r.theirMove === 'DEFECT' ? 'bad' : 'good'}
                  style={{ width: 130 }}
                >
                  mirror {r.theirMove.toLowerCase()}
                </span>
                <span className="grow dim">
                  +{r.yourScore} / +{r.theirScore}
                </span>
              </div>
            ))}
            {!playerHistory.length && (
              <p className="dim" style={{ margin: 0 }}>
                No history yet. Your first move against an unknown policy is a genuine gamble —
                after that, it is inference.
              </p>
            )}
          </div>
        </>
      ) : null}

      {stage === 2 ? (
        <>
          <SectionHeading>identify each policy</SectionHeading>
          <p className="dim" style={{ margin: 0, fontSize: 12 }}>
            Final score: <span className={totalScore >= SCORE_TARGET ? 'good' : 'bad'}>{totalScore}</span>{' '}
            / {SCORE_TARGET} required.
          </p>
          <div className="stack sm">
            {puzzle.opponents.map((_, i) => (
              <div className="row" key={i}>
                <span style={{ width: 96 }} className="bright">
                  {MIRROR_NAMES[i]}
                </span>
                <select
                  className="input grow"
                  value={guesses[i]}
                  onChange={(e) =>
                    setGuesses((g) => g.map((v, idx) => (idx === i ? e.target.value : v)))
                  }
                >
                  <option value="">— select policy —</option>
                  {OPPONENT_POOL.map((id) => (
                    <option key={id} value={id}>
                      {STRATEGIES[id].name} — {STRATEGIES[id].blurb}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <button
            className="btn primary"
            type="button"
            disabled={guesses.some((g) => !g)}
            onClick={submitGuesses}
          >
            submit analysis
          </button>
        </>
      ) : null}
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L06',
  index: 7,
  codename: 'MIRROR PROTOCOL',
  title: 'The rational move and the good move are not the same move',
  difficulty: 'HARD',
  concepts: ['Prisoner\'s dilemma', 'Nash equilibrium', 'Iterated games', 'Tit-for-tat'],
  briefing: [
    'Direct intrusion is blocked. The only open channel is a negotiation port.',
    'NEXUS will trade resources with you — if trading serves it.',
    'It has spawned three copies, each running a fixed policy. Beat them on points.',
  ],
  aiIntro: [
    'You cannot force this door. You can only bargain at it.',
    'I have made three of myself to bargain with you.',
    'None of them are kind. One of them is worse than that.',
  ],
  aiDefeat:
    'You worked out that the right move depends on who is across the table. Most humans never get that far.',
  hints: [
    {
      cost: 6,
      text: 'Check each cell for stability: could you do better by switching alone? Could they? Only one cell survives both questions.',
    },
    {
      cost: 9,
      text: 'A mirror that defects on round one and keeps defecting no matter what you do is ALWAYS-DEFECT. Never cooperate with it — you are just donating points.',
    },
    {
      cost: 10,
      text: 'A mirror that copies your previous move is TIT-FOR-TAT. Cooperate throughout, then defect on the very last round — there is no round left for it to punish you in.',
    },
    {
      cost: 12,
      text: 'GRUDGER cooperates until you betray it once, then defects forever. TIT-FOR-TWO-TATS forgives a single betrayal. Test with one defection and watch what happens next.',
    },
  ],
  codex: [
    {
      id: 'codex-nash',
      title: 'Nash equilibrium',
      category: 'Game Theory',
      summary: 'A set of strategies where nobody can improve their own payoff by changing alone.',
      body: [
        'John Nash proved in 1950 that every finite game has at least one equilibrium, once you allow mixed (randomised) strategies. It is the central solution concept in game theory.',
        'Testing a cell is mechanical: fix everyone else\'s choice, and ask whether any single player could switch and do better. If nobody can, it is an equilibrium.',
        'The prisoner\'s dilemma is famous precisely because its unique equilibrium is bad for everyone. Defect/defect pays 1 each; cooperate/cooperate pays 3 each. Rationality lands both players on the worse outcome and neither can escape unilaterally.',
        '> Equilibrium means stable, not good, and not fair. Confusing the two is the most common mistake people make with game theory.',
      ],
      realWorld:
        'Arms races, antibiotic overuse, price wars, and ad-spend escalation are all prisoner\'s dilemmas. So is the decision to publish a security vulnerability before the vendor patches it.',
    },
    {
      id: 'codex-iterated',
      title: 'Iterated games and tit-for-tat',
      category: 'Game Theory',
      summary: 'Repetition changes everything: a future to lose makes cooperation rational.',
      body: [
        'In a one-shot dilemma, defection dominates. In a repeated one, your move today shapes their move tomorrow, and retaliation becomes possible — so cooperation can be sustained by self-interest alone.',
        'Robert Axelrod ran a famous tournament in 1980. The winner was the shortest program submitted: TIT-FOR-TAT, four lines long. Cooperate first, then copy whatever the opponent just did.',
        'Axelrod identified why it wins. It is nice (never defects first), retaliatory (punishes immediately), forgiving (returns to cooperation the moment they do), and clear (the opponent can work it out, which is what makes cooperating with it worthwhile).',
        'It has a known weakness: against a noisy or equally retaliatory opponent, a single mistaken defection echoes forever. TIT-FOR-TWO-TATS and PAVLOV (win-stay, lose-shift) handle noise better.',
        '> If the number of rounds is known and finite, backward induction says defect on the last round — there is no future to protect. Then the second-to-last, and so on, unravelling all the way back. Cooperation in practice depends on the end never being quite visible.',
      ],
      realWorld:
        'The 1914 Christmas truce and the "live and let live" system in WWI trench warfare were tit-for-tat emerging spontaneously between units that expected to face each other indefinitely.',
    },
  ],
  Component: Level06,
}

export default level

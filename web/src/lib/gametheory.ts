/**
 * Game-theory engine. NEXUS is an optimal player: every strategic level in the
 * game is a solved game, and the AI plays its solution. The only way to beat it
 * is to learn the solution too.
 */

export type Move = 'COOPERATE' | 'DEFECT'

export interface Payoff {
  you: number
  them: number
}

/** payoff[yourMove][theirMove] */
export type PayoffMatrix = Record<Move, Record<Move, Payoff>>

/**
 * Classic prisoner's dilemma. Requires T > R > P > S, and 2R > T + S so that
 * sustained cooperation beats alternating exploitation.
 */
export const PRISONERS_DILEMMA: PayoffMatrix = {
  COOPERATE: {
    COOPERATE: { you: 3, them: 3 }, // Reward
    DEFECT: { you: 0, them: 5 }, //    Sucker
  },
  DEFECT: {
    COOPERATE: { you: 5, them: 0 }, // Temptation
    DEFECT: { you: 1, them: 1 }, //    Punishment
  },
}

export const STAG_HUNT: PayoffMatrix = {
  COOPERATE: {
    COOPERATE: { you: 4, them: 4 },
    DEFECT: { you: 0, them: 3 },
  },
  DEFECT: {
    COOPERATE: { you: 3, them: 0 },
    DEFECT: { you: 2, them: 2 },
  },
}

export const CHICKEN: PayoffMatrix = {
  COOPERATE: {
    COOPERATE: { you: 3, them: 3 },
    DEFECT: { you: 1, them: 4 },
  },
  DEFECT: {
    COOPERATE: { you: 4, them: 1 },
    DEFECT: { you: 0, them: 0 },
  },
}

export interface RoundResult {
  round: number
  yourMove: Move
  theirMove: Move
  yourScore: number
  theirScore: number
}

/* ------------------------------------------------------------- strategies */

export interface Strategy {
  id: string
  name: string
  blurb: string
  /** history is from the strategy's own point of view */
  play(history: RoundResult[], rand: () => number): Move
}

const opponentLastMove = (history: RoundResult[]): Move | null =>
  history.length ? history[history.length - 1].theirMove : null

export const STRATEGIES: Record<string, Strategy> = {
  titForTat: {
    id: 'titForTat',
    name: 'TIT-FOR-TAT',
    blurb: 'Cooperate first, then mirror whatever the opponent last did.',
    play: (history) => opponentLastMove(history) ?? 'COOPERATE',
  },
  alwaysDefect: {
    id: 'alwaysDefect',
    name: 'ALWAYS-DEFECT',
    blurb: 'Never cooperate. The single-round Nash equilibrium.',
    play: () => 'DEFECT',
  },
  alwaysCooperate: {
    id: 'alwaysCooperate',
    name: 'ALWAYS-COOPERATE',
    blurb: 'Never defect. Maximum payoff against saints, food for wolves.',
    play: () => 'COOPERATE',
  },
  grudger: {
    id: 'grudger',
    name: 'GRUDGER',
    blurb: 'Cooperate until betrayed once, then defect forever.',
    play: (history) => (history.some((r) => r.theirMove === 'DEFECT') ? 'DEFECT' : 'COOPERATE'),
  },
  pavlov: {
    id: 'pavlov',
    name: 'PAVLOV',
    blurb: 'Win-stay, lose-shift: repeat your move if the last round paid well.',
    play: (history) => {
      if (!history.length) return 'COOPERATE'
      const last = history[history.length - 1]
      const goodRound = last.yourScore >= 3
      if (goodRound) return last.yourMove
      return last.yourMove === 'COOPERATE' ? 'DEFECT' : 'COOPERATE'
    },
  },
  titForTwoTats: {
    id: 'titForTwoTats',
    name: 'TIT-FOR-TWO-TATS',
    blurb: 'Forgiving: only retaliates after two consecutive betrayals.',
    play: (history) => {
      if (history.length < 2) return 'COOPERATE'
      const [a, b] = history.slice(-2)
      return a.theirMove === 'DEFECT' && b.theirMove === 'DEFECT' ? 'DEFECT' : 'COOPERATE'
    },
  },
  suspicious: {
    id: 'suspicious',
    name: 'SUSPICIOUS-TFT',
    blurb: 'Tit-for-tat, but opens with a betrayal.',
    play: (history) => (history.length ? (opponentLastMove(history) as Move) : 'DEFECT'),
  },
  randomizer: {
    id: 'randomizer',
    name: 'CHAOS',
    blurb: 'Coin flip every round. Unreadable, and unexploitable in both directions.',
    play: (_history, rand) => (rand() < 0.5 ? 'COOPERATE' : 'DEFECT'),
  },
}

export function scoreRound(matrix: PayoffMatrix, yourMove: Move, theirMove: Move): Payoff {
  return matrix[yourMove][theirMove]
}

/** Runs a full iterated match between two strategies. */
export function runMatch(
  matrix: PayoffMatrix,
  a: Strategy,
  b: Strategy,
  rounds: number,
  rand: () => number,
): { history: RoundResult[]; scoreA: number; scoreB: number } {
  const historyA: RoundResult[] = []
  const historyB: RoundResult[] = []
  let scoreA = 0
  let scoreB = 0

  for (let round = 1; round <= rounds; round++) {
    const moveA = a.play(historyA, rand)
    const moveB = b.play(historyB, rand)
    const payoff = scoreRound(matrix, moveA, moveB)
    scoreA += payoff.you
    scoreB += payoff.them
    historyA.push({ round, yourMove: moveA, theirMove: moveB, yourScore: payoff.you, theirScore: payoff.them })
    historyB.push({ round, yourMove: moveB, theirMove: moveA, yourScore: payoff.them, theirScore: payoff.you })
  }

  return { history: historyA, scoreA, scoreB }
}

/* ------------------------------------------------------- nash equilibrium */

export interface NashCell {
  yourMove: Move
  theirMove: Move
}

/**
 * Pure-strategy Nash equilibria: cells where neither player gains by
 * unilaterally switching.
 */
export function findPureNashEquilibria(matrix: PayoffMatrix): NashCell[] {
  const moves: Move[] = ['COOPERATE', 'DEFECT']
  const out: NashCell[] = []
  for (const yourMove of moves) {
    for (const theirMove of moves) {
      const cell = matrix[yourMove][theirMove]
      const youCanImprove = moves.some(
        (alt) => alt !== yourMove && matrix[alt][theirMove].you > cell.you,
      )
      const theyCanImprove = moves.some(
        (alt) => alt !== theirMove && matrix[yourMove][alt].them > cell.them,
      )
      if (!youCanImprove && !theyCanImprove) out.push({ yourMove, theirMove })
    }
  }
  return out
}

/* -------------------------------------------------------------------- nim */

/**
 * Nim, and the reason it belongs in this game: the winning strategy is the XOR
 * of the pile sizes. The player already learned XOR breaking a stream cipher —
 * here the same operation decides a war.
 */
export function nimSum(piles: readonly number[]): number {
  return piles.reduce((acc, p) => acc ^ p, 0)
}

export interface NimMove {
  pile: number
  take: number
}

/** Returns a move to a zero nim-sum position, or null if the position is lost. */
export function optimalNimMove(piles: readonly number[]): NimMove | null {
  const sum = nimSum(piles)
  if (sum === 0) return null
  for (let i = 0; i < piles.length; i++) {
    const target = piles[i] ^ sum
    if (target < piles[i]) return { pile: i, take: piles[i] - target }
  }
  return null
}

/** Any legal move, used when the AI is in a lost position and must stall. */
export function fallbackNimMove(piles: readonly number[]): NimMove | null {
  for (let i = 0; i < piles.length; i++) {
    if (piles[i] > 0) return { pile: i, take: 1 }
  }
  return null
}

/* ---------------------------------------------------------------- minimax */

export interface GameNode<S> {
  isTerminal(state: S): boolean
  /** score from the maximising player's point of view */
  evaluate(state: S): number
  moves(state: S): S[]
}

export function minimax<S>(
  node: GameNode<S>,
  state: S,
  depth: number,
  maximising: boolean,
  alpha = -Infinity,
  beta = Infinity,
): number {
  if (depth === 0 || node.isTerminal(state)) return node.evaluate(state)

  let a = alpha
  let b = beta
  if (maximising) {
    let best = -Infinity
    for (const next of node.moves(state)) {
      best = Math.max(best, minimax(node, next, depth - 1, false, a, b))
      a = Math.max(a, best)
      if (b <= a) break
    }
    return best
  }
  let best = Infinity
  for (const next of node.moves(state)) {
    best = Math.min(best, minimax(node, next, depth - 1, true, a, b))
    b = Math.min(b, best)
    if (b <= a) break
  }
  return best
}

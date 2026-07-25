import type { ComponentType } from 'react'

/**
 * Level contract.
 *
 * A level is just a React component plus metadata. It receives a `LevelApi` to
 * report success, failure and narration, and a deterministic `seed` so the same
 * save file always produces the same puzzle. Everything else — layout, custom
 * widgets, 3D props, wire cutters — is the level's own business.
 *
 * To add a level: drop a file in src/levels/ and register it in registry.ts.
 */

export type Difficulty = 'TRIVIAL' | 'EASY' | 'MODERATE' | 'HARD' | 'BRUTAL' | 'NIGHTMARE'

export type CodexCategory =
  | 'Encoding'
  | 'Classical Crypto'
  | 'Modern Crypto'
  | 'Hashing'
  | 'Game Theory'
  | 'Systems'

/** A lesson unlocked by clearing a level. This is the "you actually learned something" payload. */
export interface CodexEntry {
  id: string
  title: string
  category: CodexCategory
  summary: string
  /** Plain paragraphs. Lines starting with "> " render as a callout, "` " as code. */
  body: string[]
  realWorld?: string
}

export interface Hint {
  /** Trace percentage added when the player burns this hint. */
  cost: number
  text: string
}

/** Everything a level can do to the outside world. */
export interface LevelApi {
  /** Puzzle solved. Advances the campaign. */
  solve(): void
  /** Wrong answer. Adds trace and lets NEXUS gloat. */
  fail(reason?: string): void
  /** Write a line to the shared terminal feed. */
  log(line: string, tone?: TerminalTone): void
  /** Make NEXUS say something. */
  aiSays(line: string): void
  /** Directly adjust the trace meter (0-100). */
  addTrace(amount: number): void
  /** Trigger a screen/3D glitch burst. */
  glitch(): void
  seed: number
}

export type TerminalTone =
  | 'normal'
  | 'good'
  | 'bad'
  | 'warn'
  | 'info'
  | 'ai'
  | 'system'
  | 'dim'

export interface TerminalLine {
  id: number
  text: string
  tone: TerminalTone
}

export interface LevelProps {
  api: LevelApi
  seed: number
}

export interface LevelDefinition {
  /** Stable id, e.g. 'L01'. Used as the save key — never renumber a released level. */
  id: string
  /** Display order, 1-based. */
  index: number
  codename: string
  title: string
  difficulty: Difficulty
  /** Shown on the level card, and in the codex index. */
  concepts: string[]
  /** Mission briefing, one string per line. */
  briefing: string[]
  /** NEXUS's opening taunt(s). */
  aiIntro: string[]
  /** What NEXUS says when you beat it. */
  aiDefeat: string
  /** Seconds before trace maxes out on its own. Omit for untimed levels. */
  timeLimitSec?: number
  /** Passive trace gained per second while the level is open. */
  tracePerSecond?: number
  hints: Hint[]
  codex: CodexEntry[]
  /**
   * Toolkit tabs this mission expects you to use. Rendered as one-click chips
   * above the puzzle so nobody has to guess which instrument applies.
   */
  tools?: ToolTab[]
  Component: ComponentType<LevelProps>
}

export type ToolTab = 'decode' | 'caesar' | 'vigenere' | 'xor' | 'hash' | 'freq' | 'math'

export interface LevelRecord {
  levelId: string
  completed: boolean
  bestTimeMs: number
  hintsUsed: number
  attempts: number
  score: number
}

export type GamePhase =
  | 'boot'
  | 'home'
  | 'menu'
  | 'story'
  | 'briefing'
  | 'playing'
  | 'debrief'
  | 'traced'
  | 'endgame'

export interface Settings {
  reducedMotion: boolean
  crtEffect: boolean
  soundEnabled: boolean
}

import type { ComponentType } from 'react'

// A level is a React component plus metadata; new levels get registered in registry.ts.

export type Difficulty = 'TRIVIAL' | 'EASY' | 'MODERATE' | 'HARD' | 'BRUTAL' | 'NIGHTMARE'

export type CodexCategory =
  | 'Encoding'
  | 'Classical Crypto'
  | 'Modern Crypto'
  | 'Hashing'
  | 'Game Theory'
  | 'Systems'

/** Lesson unlocked by clearing a level. */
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

export interface LevelApi {
  solve(): void
  /** Wrong answer; adds trace. */
  fail(reason?: string): void
  log(line: string, tone?: TerminalTone): void
  aiSays(line: string): void
  /** Adjust the trace meter (0-100). */
  addTrace(amount: number): void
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
  concepts: string[]
  /** One string per line. */
  briefing: string[]
  aiIntro: string[]
  aiDefeat: string
  /** Seconds before trace maxes out on its own. Omit for untimed levels. */
  timeLimitSec?: number
  /** Passive trace gained per second while the level is open. */
  tracePerSecond?: number
  hints: Hint[]
  codex: CodexEntry[]
  /** Toolkit tabs surfaced as chips above the puzzle. */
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

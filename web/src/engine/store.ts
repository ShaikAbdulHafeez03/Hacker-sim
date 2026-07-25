import { create } from 'zustand'
import { LEVELS, levelByIndex } from './registry'
import { clearSave, loadSave, persistSave, type SaveData } from './save'
import { beatsFor, type StoryBeat } from '@/story/script'
import { seedFromString } from '@/lib/rng'
import type {
  GamePhase,
  LevelApi,
  LevelDefinition,
  Settings,
  TerminalLine,
  TerminalTone,
} from './types'

const MAX_TERMINAL_LINES = 220

/** Points awarded for a clean, hintless, fast clear. */
const DIFFICULTY_BASE: Record<LevelDefinition['difficulty'], number> = {
  TRIVIAL: 100,
  EASY: 200,
  MODERATE: 350,
  HARD: 550,
  BRUTAL: 800,
  NIGHTMARE: 1200,
}

export interface GameState {
  phase: GamePhase
  save: SaveData
  currentIndex: number
  trace: number
  levelStartedAt: number
  hintsUsedThisLevel: number
  revealedHints: number[]
  attemptsThisLevel: number
  terminal: TerminalLine[]
  aiLines: string[]
  glitchKey: number
  lastLevelScore: number
  lastLevelTimeMs: number
  pendingBeat: StoryBeat | null
  storyThen: 'briefing' | 'advance'

  /* actions */
  bootComplete(): void
  openHome(): void
  openMenu(): void
  beginLevel(index: number): void
  finishDebrief(): void
  advanceStory(): void
  startPlaying(): void
  solveLevel(): void
  failAttempt(reason?: string): void
  addTrace(amount: number): void
  tickTrace(deltaSeconds: number): void
  revealHint(hintIndex: number): void
  log(text: string, tone?: TerminalTone): void
  aiSays(line: string): void
  glitch(): void
  clearTerminal(): void
  nextLevel(): void
  retryLevel(): void
  abortToMenu(): void
  updateSettings(patch: Partial<Settings>): void
  markTutorialSeen(): void
  resetProgress(): void
}

let terminalLineId = 0

function commit(save: SaveData): SaveData {
  persistSave(save)
  return save
}

export const useGame = create<GameState>((set, get) => ({
  phase: 'boot',
  save: loadSave(),
  currentIndex: 1,
  trace: 0,
  levelStartedAt: 0,
  hintsUsedThisLevel: 0,
  revealedHints: [],
  attemptsThisLevel: 0,
  terminal: [],
  aiLines: [],
  glitchKey: 0,
  lastLevelScore: 0,
  lastLevelTimeMs: 0,
  pendingBeat: null,
  storyThen: 'briefing',

  bootComplete: () => set({ phase: 'home' }),

  openHome: () => set({ phase: 'home', trace: 0 }),

  openMenu: () => set({ phase: 'menu' }),

  beginLevel: (index) => {
    const level = levelByIndex(index)
    if (!level) return
    const before = beatsFor(level.id).before
    set({
      phase: before ? 'story' : 'briefing',
      pendingBeat: before ?? null,
      storyThen: 'briefing',
      currentIndex: index,
      trace: 0,
      hintsUsedThisLevel: 0,
      revealedHints: [],
      attemptsThisLevel: 0,
      terminal: [],
      aiLines: [...level.aiIntro],
    })
  },

  /** Called from the debrief screen — plays the closing beat, then advances. */
  finishDebrief: () => {
    const level = levelByIndex(get().currentIndex)
    const after = level ? beatsFor(level.id).after : undefined
    if (after) {
      set({ phase: 'story', pendingBeat: after, storyThen: 'advance' })
      return
    }
    get().nextLevel()
  },

  advanceStory: () => {
    const { storyThen } = get()
    set({ pendingBeat: null })
    if (storyThen === 'briefing') {
      set({ phase: 'briefing' })
    } else {
      get().nextLevel()
    }
  },

  startPlaying: () => {
    const level = levelByIndex(get().currentIndex)
    if (!level) return
    set({ phase: 'playing', levelStartedAt: Date.now() })
    get().log(`>> uplink established :: ${level.codename}`, 'system')
    for (const line of level.briefing) get().log(line, 'dim')
  },

  solveLevel: () => {
    const state = get()
    const level = levelByIndex(state.currentIndex)
    if (!level || state.phase !== 'playing') return

    const timeMs = Date.now() - state.levelStartedAt
    const base = DIFFICULTY_BASE[level.difficulty]
    const hintPenalty = state.hintsUsedThisLevel * 0.15
    const tracePenalty = state.trace / 200
    const attemptPenalty = Math.max(0, state.attemptsThisLevel - 1) * 0.05
    const multiplier = Math.max(0.15, 1 - hintPenalty - tracePenalty - attemptPenalty)
    const score = Math.round(base * multiplier)

    const previous = state.save.records[level.id]
    const records = {
      ...state.save.records,
      [level.id]: {
        levelId: level.id,
        completed: true,
        bestTimeMs: previous?.completed ? Math.min(previous.bestTimeMs, timeMs) : timeMs,
        hintsUsed: state.hintsUsedThisLevel,
        attempts: state.attemptsThisLevel + 1,
        score: Math.max(previous?.score ?? 0, score),
      },
    }

    const newCodex = new Set(state.save.unlockedCodex)
    for (const entry of level.codex) newCodex.add(entry.id)

    const save = commit({
      ...state.save,
      records,
      unlockedCodex: [...newCodex],
      highestUnlockedIndex: Math.max(state.save.highestUnlockedIndex, level.index + 1),
      totalScore: Object.values(records).reduce((acc, r) => acc + r.score, 0),
    })

    set({
      phase: 'debrief',
      save,
      lastLevelScore: score,
      lastLevelTimeMs: timeMs,
      aiLines: [level.aiDefeat],
    })
  },

  failAttempt: (reason) => {
    const state = get()
    set({ attemptsThisLevel: state.attemptsThisLevel + 1 })
    if (reason) state.log(reason, 'bad')
    state.addTrace(6)
    state.glitch()
  },

  addTrace: (amount) => {
    const next = Math.min(100, Math.max(0, get().trace + amount))
    set({ trace: next })
    if (next >= 100 && get().phase === 'playing') {
      set({
        phase: 'traced',
        aiLines: ['TRACE COMPLETE.', 'I know where you are.', 'Did you think I was not watching?'],
      })
    }
  },

  tickTrace: (deltaSeconds) => {
    const state = get()
    if (state.phase !== 'playing') return
    const level = levelByIndex(state.currentIndex)
    if (!level) return
    const perSecond =
      level.tracePerSecond ?? (level.timeLimitSec ? 100 / level.timeLimitSec : 0)
    if (perSecond > 0) state.addTrace(perSecond * deltaSeconds)
  },

  revealHint: (hintIndex) => {
    const state = get()
    if (state.revealedHints.includes(hintIndex)) return
    const level = levelByIndex(state.currentIndex)
    const hint = level?.hints[hintIndex]
    if (!hint) return
    set({
      revealedHints: [...state.revealedHints, hintIndex],
      hintsUsedThisLevel: state.hintsUsedThisLevel + 1,
    })
    state.addTrace(hint.cost)
    state.log(`[HINT] ${hint.text}`, 'warn')
  },

  log: (text, tone = 'normal') => {
    set((state) => ({
      terminal: [...state.terminal, { id: ++terminalLineId, text, tone }].slice(-MAX_TERMINAL_LINES),
    }))
  },

  aiSays: (line) => {
    set((state) => ({ aiLines: [...state.aiLines.slice(-4), line] }))
  },

  glitch: () => set((state) => ({ glitchKey: state.glitchKey + 1 })),

  clearTerminal: () => set({ terminal: [] }),

  nextLevel: () => {
    const next = get().currentIndex + 1
    if (next > LEVELS.length) {
      set({ phase: 'endgame' })
      return
    }
    get().beginLevel(next)
  },

  retryLevel: () => get().beginLevel(get().currentIndex),

  abortToMenu: () => set({ phase: 'menu', trace: 0 }),

  updateSettings: (patch) => {
    const save = commit({ ...get().save, settings: { ...get().save.settings, ...patch } })
    set({ save })
  },

  markTutorialSeen: () => {
    set({ save: commit({ ...get().save, seenTutorial: true }) })
  },

  resetProgress: () => {
    clearSave()
    set({
      save: loadSave(),
      phase: 'menu',
      currentIndex: 1,
      trace: 0,
      terminal: [],
      aiLines: [],
    })
  },
}))

/* ------------------------------------------------------------- selectors */

export const useCurrentLevel = (): LevelDefinition | undefined =>
  useGame((s) => levelByIndex(s.currentIndex))

export function levelSeed(runSeed: number, levelId: string): number {
  return (seedFromString(levelId) ^ runSeed) >>> 0
}

/**
 * Builds the api object handed to a level component. Every method reads the
 * store lazily so the object stays referentially stable across renders and can
 * safely be memoised by the level.
 */
export function makeLevelApi(seed: number): LevelApi {
  return {
    seed,
    solve: () => useGame.getState().solveLevel(),
    fail: (reason) => useGame.getState().failAttempt(reason ?? 'ACCESS DENIED.'),
    log: (line, tone) => useGame.getState().log(line, tone),
    aiSays: (line) => useGame.getState().aiSays(line),
    addTrace: (amount) => useGame.getState().addTrace(amount),
    glitch: () => useGame.getState().glitch(),
  }
}

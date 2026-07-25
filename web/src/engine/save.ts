import type { LevelRecord, Settings } from './types'

const STORAGE_KEY = 'nexus-protocol/save/v2'

export interface SaveData {
  version: 2
  runSeed: number
  records: Record<string, LevelRecord>
  unlockedCodex: string[]
  highestUnlockedIndex: number
  totalScore: number
  seenTutorial: boolean
  settings: Settings
}

export const DEFAULT_SETTINGS: Settings = {
  reducedMotion: false,
  crtEffect: true,
  soundEnabled: true,
}

export function emptySave(): SaveData {
  return {
    version: 2,
    runSeed: Math.floor(Math.random() * 0xffffffff),
    records: {},
    unlockedCodex: [],
    highestUnlockedIndex: 1,
    totalScore: 0,
    seenTutorial: false,
    settings: { ...DEFAULT_SETTINGS },
  }
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptySave()
    const parsed = JSON.parse(raw) as Partial<SaveData>
    if (parsed.version !== 2) return emptySave()
    const base = emptySave()
    return {
      ...base,
      ...parsed,
      version: 2,
      records: parsed.records ?? {},
      unlockedCodex: parsed.unlockedCodex ?? [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    }
  } catch {
    return emptySave()
  }
}

export function persistSave(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Private browsing or a full quota. The game is still playable, just not resumable.
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

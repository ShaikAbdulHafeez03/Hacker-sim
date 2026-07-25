import type { LevelDefinition } from './types'

import level01 from '@/levels/level01-caesar'
import level02 from '@/levels/level02-encoding'
import level03 from '@/levels/level03-xor'
import level04 from '@/levels/level04-hash'
import level05 from '@/levels/level05-vigenere'
import level06 from '@/levels/level06-dilemma'
import level07 from '@/levels/level07-logic'
import level08 from '@/levels/level08-rsa'
import level09 from '@/levels/level09-bomb'
import level10 from '@/levels/level10-nexus'
import level11 from '@/levels/level11-artifact'
import level12 from '@/levels/level12-injection'

/**
 * THE LEVEL REGISTRY.
 *
 * Adding a level is two steps:
 *   1. Create src/levels/levelNN-name.tsx exporting a default LevelDefinition.
 *   2. Import it here and add it to the array below.
 *
 * Order is taken from each level's `index` field, not from array position, so
 * you can insert a level mid-campaign by renumbering indices without touching
 * anything else. Never change a released level's `id` — it is the save key.
 */
const REGISTERED: LevelDefinition[] = [
  level01,
  level02,
  level03,
  level04,
  level05,
  level06,
  level07,
  level08,
  level09,
  level10,
  level11,
  level12,
]

export const LEVELS: LevelDefinition[] = [...REGISTERED].sort((a, b) => a.index - b.index)

export const levelByIndex = (index: number): LevelDefinition | undefined =>
  LEVELS.find((l) => l.index === index)

export const levelById = (id: string): LevelDefinition | undefined =>
  LEVELS.find((l) => l.id === id)

export const ALL_CODEX = LEVELS.flatMap((l) => l.codex)

if (import.meta.env.DEV) {
  const ids = new Set<string>()
  const indices = new Set<number>()
  for (const level of LEVELS) {
    if (ids.has(level.id)) console.error(`[registry] duplicate level id: ${level.id}`)
    if (indices.has(level.index)) console.error(`[registry] duplicate index: ${level.index}`)
    ids.add(level.id)
    indices.add(level.index)
  }
}

/**
 * Render smoke test. Temporary build-time check, not shipped.
 *
 * Server-renders every level and screen with a stubbed api to catch crashes in
 * initial render, hook usage and the module graph. Effects do not run under
 * renderToString, so this proves "it mounts", not "it plays".
 */

import { renderToString } from 'react-dom/server'
import { LEVELS } from '../src/engine/registry'
import { makeLevelApi } from '../src/engine/store'
import type { LevelApi } from '../src/engine/types'
import App from '../src/App'
import { Codex } from '../src/ui/Codex'
import { Toolkit } from '../src/ui/Toolkit'

let failures = 0

function attempt(label: string, fn: () => string) {
  try {
    const html = fn()
    if (!html || html.length < 20) {
      failures++
      console.error(`  FAIL  ${label} — rendered ${html.length} chars`)
      return
    }
    console.log(`  ok    ${label} (${html.length} chars)`)
  } catch (error) {
    failures++
    console.error(`  FAIL  ${label} — ${(error as Error).message}`)
  }
}

const api: LevelApi = makeLevelApi(12345)

console.log('\n▸ levels')
for (const level of LEVELS) {
  const Component = level.Component
  attempt(`${level.id} ${level.codename}`, () =>
    renderToString(<Component api={api} seed={(level.index * 2654435761) >>> 0} />),
  )
}

console.log('\n▸ shell')
attempt('App', () => renderToString(<App />))
attempt('Codex', () => renderToString(<Codex onBack={() => {}} />))
attempt('Toolkit', () => renderToString(<Toolkit onClose={() => {}} />))

console.log('\n▸ level metadata')
const ids = new Set<string>()
const indices = new Set<number>()
for (const level of LEVELS) {
  if (ids.has(level.id)) {
    failures++
    console.error(`  FAIL  duplicate id ${level.id}`)
  }
  if (indices.has(level.index)) {
    failures++
    console.error(`  FAIL  duplicate index ${level.index}`)
  }
  if (!level.codex.length) {
    failures++
    console.error(`  FAIL  ${level.id} has no codex entries`)
  }
  if (!level.hints.length) {
    failures++
    console.error(`  FAIL  ${level.id} has no hints`)
  }
  ids.add(level.id)
  indices.add(level.index)
}
const codexIds = LEVELS.flatMap((l) => l.codex.map((c) => c.id))
if (new Set(codexIds).size !== codexIds.length) {
  failures++
  console.error('  FAIL  duplicate codex entry ids')
}
console.log(`  ok    ${LEVELS.length} levels, ${codexIds.length} codex entries, ids unique`)

console.log(`\n${'─'.repeat(52)}`)
if (failures === 0) {
  console.log('ALL CLEAR — everything renders.')
} else {
  console.log(`${failures} FAILURES.`)
  process.exitCode = 1
}

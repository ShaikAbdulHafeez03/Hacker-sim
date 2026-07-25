import { useMemo, useState } from 'react'
import { ALL_CODEX, LEVELS } from '@/engine/registry'
import { useGame } from '@/engine/store'
import type { CodexCategory, CodexEntry } from '@/engine/types'
import { Panel } from './primitives'

const CATEGORY_ORDER: CodexCategory[] = [
  'Encoding',
  'Classical Crypto',
  'Modern Crypto',
  'Hashing',
  'Game Theory',
  'Systems',
]

/** Renders a codex body line. "> " is a callout, "` " is a code block. */
function BodyLine({ line }: { line: string }) {
  if (line.startsWith('> ')) return <p className="codex-callout">{line.slice(2)}</p>
  if (line.startsWith('` ')) return <code className="codex-code">{line.slice(2)}</code>
  return <p>{line}</p>
}

export function CodexEntryCard({ entry }: { entry: CodexEntry }) {
  return (
    <article className="codex-entry">
      <h3>{entry.title}</h3>
      <div className="row wrap" style={{ marginBottom: 9 }}>
        <span className="tag">{entry.category}</span>
      </div>
      <p className="dim">{entry.summary}</p>
      {entry.body.map((line, i) => (
        <BodyLine key={i} line={line} />
      ))}
      {entry.realWorld ? (
        <p className="codex-callout">
          <strong>In the wild:</strong> {entry.realWorld}
        </p>
      ) : null}
    </article>
  )
}

/**
 * The learning journal. Entries unlock as levels are cleared, so the codex is a
 * record of what the player has actually earned rather than a wiki dump.
 */
export function Codex({ onBack }: { onBack: () => void }) {
  const unlocked = useGame((s) => s.save.unlockedCodex)
  const [filter, setFilter] = useState<CodexCategory | 'ALL'>('ALL')

  const unlockedSet = useMemo(() => new Set(unlocked), [unlocked])
  const visible = ALL_CODEX.filter((e) => filter === 'ALL' || e.category === filter)

  const lockedCountByLevel = LEVELS.filter((l) => l.codex.some((c) => !unlockedSet.has(c.id))).length

  return (
    <div className="page">
      <div className="page-inner">
        <div className="row spread">
          <div>
            <h1 className="title-huge" style={{ fontSize: 34 }}>
              CODEX
            </h1>
            <div className="title-sub">
              {unlockedSet.size}/{ALL_CODEX.length} entries recovered
              {lockedCountByLevel > 0 ? ` · ${lockedCountByLevel} levels still hold intel` : ''}
            </div>
          </div>
          <button className="btn ghost" type="button" onClick={onBack}>
            back
          </button>
        </div>

        <div className="row wrap">
          <button
            type="button"
            className={`btn small ${filter === 'ALL' ? 'primary' : 'ghost'}`}
            onClick={() => setFilter('ALL')}
          >
            all
          </button>
          {CATEGORY_ORDER.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn small ${filter === cat ? 'primary' : 'ghost'}`}
              onClick={() => setFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="stack">
          {visible.map((entry) =>
            unlockedSet.has(entry.id) ? (
              <CodexEntryCard key={entry.id} entry={entry} />
            ) : (
              <div className="codex-entry" key={entry.id} style={{ borderLeftColor: '#334' }}>
                <h3 className="dim">[ ENCRYPTED ]</h3>
                <p className="dim">
                  {entry.category} — clear the level that teaches this to decrypt the entry.
                </p>
              </div>
            ),
          )}
          {!visible.length && <Panel title="empty">Nothing in this category yet.</Panel>}
        </div>
      </div>
    </div>
  )
}

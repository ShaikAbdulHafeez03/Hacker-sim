import { useEffect, useRef } from 'react'
import { useGame } from '@/engine/store'
import { Panel } from './primitives'

export function Terminal() {
  const lines = useGame((s) => s.terminal)
  const clearTerminal = useGame((s) => s.clearTerminal)
  const feedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = feedRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [lines.length])

  return (
    <Panel
      title="console"
      sub="/dev/nexus0"
      className="term"
      bodyClassName="tight"
      right={
        <button className="btn ghost small" onClick={clearTerminal} type="button">
          clear
        </button>
      }
    >
      <div className="terminal-feed" ref={feedRef}>
        {lines.map((line) => (
          <div key={line.id} className={`terminal-line ${line.tone}`}>
            {line.text}
          </div>
        ))}
        <div className="terminal-line dim cursor" />
      </div>
    </Panel>
  )
}

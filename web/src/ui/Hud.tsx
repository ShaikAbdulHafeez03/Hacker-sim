import { useEffect, useRef, useState } from 'react'
import { useCurrentLevel, useGame } from '@/engine/store'
import { Panel } from './primitives'

export function TraceMeter() {
  const trace = useGame((s) => s.trace)
  const hot = trace > 70
  return (
    <div className={`trace ${hot ? 'hot' : ''}`}>
      <span className="trace-label">TRACE</span>
      <div className="trace-track">
        <div className="trace-fill" style={{ width: `${trace}%` }} />
      </div>
      <span className="trace-value">{trace.toFixed(0)}%</span>
    </div>
  )
}

/** Types NEXUS's latest line out character by character. */
function useTypewriter(text: string, speed = 22): string {
  const [shown, setShown] = useState('')
  const timerRef = useRef<number>(0)

  useEffect(() => {
    setShown('')
    if (!text) return
    let index = 0
    const step = () => {
      index += 1
      setShown(text.slice(0, index))
      if (index < text.length) {
        timerRef.current = window.setTimeout(step, speed)
      }
    }
    timerRef.current = window.setTimeout(step, speed)
    return () => window.clearTimeout(timerRef.current)
  }, [text, speed])

  return shown
}

export function AIPanel() {
  const aiLines = useGame((s) => s.aiLines)
  const trace = useGame((s) => s.trace)
  const latest = aiLines[aiLines.length - 1] ?? ''
  const typed = useTypewriter(latest)
  const angry = trace > 60

  return (
    <Panel
      title="nexus"
      sub={angry ? 'hostile' : 'observing'}
      className="ai-panel"
      bodyClassName="tight"
    >
      <div className="ai-face">
        <div className={`ai-orb ${angry ? 'angry' : ''}`} />
        <div>
          <div className="ai-name">N E X U S</div>
          <div className="ai-status">
            {angry ? 'threat response: ACTIVE' : 'core temp nominal'}
          </div>
        </div>
      </div>
      <div className="ai-log">
        {aiLines.slice(0, -1).map((line, i) => (
          <div key={`${i}-${line.slice(0, 12)}`} className="ai-line">
            {line}
          </div>
        ))}
        {latest ? (
          <div className="ai-line latest">
            {typed}
            {typed.length < latest.length ? <span className="cursor" /> : null}
          </div>
        ) : null}
      </div>
    </Panel>
  )
}

/**
 * Hints cost trace. That is the whole design: help is available, it is never
 * free, and the score at the end remembers.
 */
export function HintPanel() {
  const revealed = useGame((s) => s.revealedHints)
  const revealHint = useGame((s) => s.revealHint)
  const level = useCurrentLevel()

  if (!level || level.hints.length === 0) return null

  return (
    <Panel title="intel" sub={`${revealed.length}/${level.hints.length} burned`}>
      <div className="stack sm">
        {level.hints.map((hint, index) => {
          const isOpen = revealed.includes(index)
          return (
            <div className="hint-item" key={index}>
              {isOpen ? (
                <span className="hint-text">{hint.text}</span>
              ) : (
                <>
                  <span className="hint-text dim">Intel fragment {index + 1} — sealed</span>
                  <button
                    className="btn ghost small"
                    type="button"
                    onClick={() => revealHint(index)}
                  >
                    +{hint.cost}% trace
                  </button>
                </>
              )}
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

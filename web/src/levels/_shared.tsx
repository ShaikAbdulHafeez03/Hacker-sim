import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { LevelApi, TerminalTone } from '@/engine/types'

/**
 * Helpers shared by every level. Keeping the boilerplate here means a new level
 * file is almost entirely puzzle logic.
 */

/**
 * Fires once per level mount, even under React StrictMode's double-invoke in
 * development — otherwise every intro line would print twice.
 */
export function useIntro(lines: [string, TerminalTone?][], api: LevelApi) {
  const fired = useRef(false)
  useEffect(() => {
    if (fired.current) return
    fired.current = true
    for (const [text, tone] of lines) api.log(text, tone ?? 'normal')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api])
}

/** Countdown that reports every whole second and fires once at zero. */
export function useCountdown(seconds: number, onExpire: () => void, running = true) {
  const [remaining, setRemaining] = useState(seconds)
  const expired = useRef(false)
  const onExpireRef = useRef(onExpire)
  onExpireRef.current = onExpire

  useEffect(() => {
    if (!running) return
    const started = performance.now()
    const id = window.setInterval(() => {
      const left = Math.max(0, seconds - (performance.now() - started) / 1000)
      setRemaining(left)
      if (left <= 0 && !expired.current) {
        expired.current = true
        window.clearInterval(id)
        onExpireRef.current()
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [seconds, running])

  return remaining
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Multi-stage progress rail used by the longer levels. */
export function StageRail({
  stages,
  current,
}: {
  stages: string[]
  current: number
}) {
  return (
    <div className="row wrap" style={{ gap: 8 }}>
      {stages.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'active' : 'todo'
        return (
          <span
            key={label}
            className="tag"
            style={{
              color:
                state === 'done'
                  ? 'var(--green)'
                  : state === 'active'
                    ? 'var(--accent)'
                    : 'var(--text-dim)',
              borderColor: state === 'todo' ? 'var(--line)' : 'var(--line-strong)',
              opacity: state === 'todo' ? 0.55 : 1,
            }}
          >
            {state === 'done' ? '✓ ' : ''}
            {i + 1}. {label}
          </span>
        )
      })}
    </div>
  )
}

/** Standard level intro block: what you are looking at and what you must do. */
export function Objective({ children }: { children: ReactNode }) {
  return (
    <div
      className="mono-block"
      style={{ borderLeftColor: 'var(--cyan)', color: 'var(--text)', fontSize: 12.5 }}
    >
      {children}
    </div>
  )
}

/** Collapsible reference card — the in-level "manual". */
export function Manual({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="stack sm">
      <button className="btn ghost small" type="button" onClick={() => setOpen((o) => !o)}>
        {open ? '▾' : '▸'} {title}
      </button>
      {open ? (
        <div className="codex-entry" style={{ borderLeftColor: 'var(--amber)' }}>
          {children}
        </div>
      ) : null}
    </div>
  )
}

/** Small labelled readout used all over the levels. */
export function Readout({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="stack sm" style={{ gap: 3 }}>
      <span className="field-label" style={{ margin: 0 }}>
        {label}
      </span>
      <span className={tone ?? 'bright'} style={{ letterSpacing: '0.08em' }}>
        {value}
      </span>
    </div>
  )
}

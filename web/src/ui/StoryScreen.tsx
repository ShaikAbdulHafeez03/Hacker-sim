import { useCallback, useEffect, useRef, useState } from 'react'
import { ACTS, SPEAKERS, type StoryBeat } from '@/story/script'

/**
 * Cinematic beat player. One line at a time, click or space to advance;
 * clicking mid-line completes it instantly rather than making you wait.
 */
export function StoryScreen({ beat, onDone }: { beat: StoryBeat; onDone: () => void }) {
  const [lineIndex, setLineIndex] = useState(0)
  const [charCount, setCharCount] = useState(0)
  const timerRef = useRef<number>(0)

  const currentLine = beat.lines[lineIndex]
  const fullText = currentLine?.text ?? ''
  const isTyping = charCount < fullText.length
  const isLastLine = lineIndex >= beat.lines.length - 1

  // Typewriter for the active line.
  useEffect(() => {
    setCharCount(0)
    if (!fullText) return
    let index = 0
    const step = () => {
      index += 2
      setCharCount(Math.min(index, fullText.length))
      if (index < fullText.length) timerRef.current = window.setTimeout(step, 12)
    }
    timerRef.current = window.setTimeout(step, 12)
    return () => window.clearTimeout(timerRef.current)
  }, [fullText])

  const advance = useCallback(() => {
    if (isTyping) {
      window.clearTimeout(timerRef.current)
      setCharCount(fullText.length)
      return
    }
    if (isLastLine) {
      onDone()
      return
    }
    setLineIndex((i) => i + 1)
  }, [isTyping, isLastLine, fullText.length, onDone])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault()
        advance()
      }
      if (event.key === 'Escape') onDone()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [advance, onDone])

  const act = ACTS.find((a) => a.number === beat.act)

  return (
    <div className="story-screen" onClick={advance} role="presentation">
      <div className="story-inner">
        <header className="story-header">
          {act ? (
            <div className="story-act">
              ACT {act.number} · {act.name}
            </div>
          ) : null}
          <h1 className="story-title">{beat.title}</h1>
          {beat.subtitle ? <div className="story-subtitle">{beat.subtitle}</div> : null}
        </header>

        <div className="story-lines">
          {beat.lines.slice(0, lineIndex + 1).map((line, i) => {
            const profile = SPEAKERS[line.speaker]
            const isActive = i === lineIndex
            const text = isActive ? fullText.slice(0, charCount) : line.text
            const isNarration = line.speaker === 'NARRATION'
            return (
              <div
                key={i}
                className={`story-line ${isNarration ? 'narration' : ''} ${isActive ? 'active' : 'past'}`}
              >
                {!isNarration ? (
                  <div className="story-speaker" style={{ color: profile.colour }}>
                    <span className="story-speaker-dot" style={{ background: profile.colour }} />
                    {profile.name}
                    {profile.role ? <span className="story-role"> — {profile.role}</span> : null}
                  </div>
                ) : null}
                <p style={!isNarration ? { borderLeftColor: profile.colour } : undefined}>
                  {text}
                  {isActive && isTyping ? <span className="cursor" /> : null}
                </p>
              </div>
            )
          })}
        </div>

        <footer className="story-footer">
          <span className="dim">
            {lineIndex + 1} / {beat.lines.length}
          </span>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn ghost small" type="button" onClick={(e) => { e.stopPropagation(); onDone() }}>
              skip [esc]
            </button>
            <button className="btn primary" type="button" onClick={(e) => { e.stopPropagation(); advance() }}>
              {isTyping ? 'reveal' : isLastLine ? 'continue' : 'next [space]'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}

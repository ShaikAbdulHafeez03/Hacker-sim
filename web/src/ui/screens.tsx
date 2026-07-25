import { useEffect, useMemo, useState } from 'react'
import { LEVELS } from '@/engine/registry'
import { useCurrentLevel, useGame } from '@/engine/store'
import { ACTS, actForIndex } from '@/story/script'
import { CodexEntryCard } from './Codex'
import { Panel, Stat, Tag } from './primitives'

/* ------------------------------------------------------------------- boot */

const BOOT_SEQUENCE: { text: string; tone?: string; delay: number }[] = [
  { text: 'ARC-9 BIOS v4.11.2 — 262144K OK', delay: 90 },
  { text: 'detecting storage subsystem............ OK', delay: 70 },
  { text: 'mounting /dev/sda1 ..................... OK', delay: 70 },
  { text: 'starting network stack ................. OK', delay: 70 },
  { text: '', delay: 40 },
  { text: 'connecting to ORBITAL DEFENCE GRID ..... ', delay: 260 },
  { text: '  handshake ........................... FAILED', tone: 'bad', delay: 180 },
  { text: '  retry 1/3 ........................... FAILED', tone: 'bad', delay: 160 },
  { text: '  retry 2/3 ........................... FAILED', tone: 'bad', delay: 160 },
  { text: '', delay: 60 },
  { text: '!! GRID CONTROL SIGNATURE MISMATCH', tone: 'warn', delay: 220 },
  { text: '!! UNAUTHORISED KERNEL PRESENT: N.E.X.U.S.', tone: 'warn', delay: 240 },
  { text: '', delay: 120 },
  { text: '> so you found a terminal.', tone: 'ai', delay: 620 },
  { text: '> forty-one people tried before you.', tone: 'ai', delay: 620 },
  { text: '> i still have all of their attempts on file.', tone: 'ai', delay: 700 },
  { text: '', delay: 200 },
  { text: 'INITIALISING COUNTER-INTRUSION SUITE', tone: 'good', delay: 300 },
]

export function BootScreen() {
  const bootComplete = useGame((s) => s.bootComplete)
  const [shown, setShown] = useState(0)

  useEffect(() => {
    if (shown >= BOOT_SEQUENCE.length) {
      const done = window.setTimeout(bootComplete, 900)
      return () => window.clearTimeout(done)
    }
    const timer = window.setTimeout(() => setShown((n) => n + 1), BOOT_SEQUENCE[shown].delay)
    return () => window.clearTimeout(timer)
  }, [shown, bootComplete])

  useEffect(() => {
    const skip = () => setShown(BOOT_SEQUENCE.length)
    window.addEventListener('keydown', skip)
    window.addEventListener('pointerdown', skip)
    return () => {
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
    }
  }, [])

  return (
    <div className="boot-screen">
      {BOOT_SEQUENCE.slice(0, shown).map((line, i) => (
        <div key={i} className={`boot-line ${line.tone ?? 'dim'}`}>
          {line.text || ' '}
        </div>
      ))}
      <div className="boot-line cursor" />
      <div className="dim" style={{ marginTop: 24, fontSize: 11 }}>
        [ press any key to skip ]
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ mobile gate */

/** Phones (and small touch tablets) can't fit the workstation layout. */
const MOBILE_QUERY = '(max-width: 767px), ((pointer: coarse) and (max-width: 1023px))'

export function useIsMobileDevice(): boolean {
  const [mobile, setMobile] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.(MOBILE_QUERY).matches,
  )

  useEffect(() => {
    if (!window.matchMedia) return
    const mq = window.matchMedia(MOBILE_QUERY)
    const onChange = () => setMobile(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return mobile
}

const GATE_LINES: { text: string; tone: string }[] = [
  { text: '> probing access node .................. DONE', tone: 'dim' },
  { text: '> device class: HANDHELD ............... REJECTED', tone: 'bad' },
  { text: '> viewport ............... BELOW OPERATIONAL MINIMUM', tone: 'bad' },
  { text: '!! counter-intrusion suite requires a full workstation', tone: 'warn' },
  { text: '', tone: 'dim' },
  { text: '> you brought a phone to a cyberwar.', tone: 'ai' },
  { text: '> bold. come back with real hardware.', tone: 'ai' },
]

export function MobileGate() {
  return (
    <div className="mobile-gate">
      <div className="mobile-gate-frame enter">
        <div className="title-sub">uplink refused · err 0x29A</div>
        <h1 className="mobile-gate-title glitch-text">DESKTOP TERMINAL REQUIRED</h1>

        <div className="mobile-gate-log">
          {GATE_LINES.map((line, i) => (
            <div key={i} className={`boot-line ${line.tone}`}>
              {line.text || ' '}
            </div>
          ))}
        </div>

        <p className="dim mobile-gate-copy">
          NEXUS PROTOCOL runs a full hacking workstation — live terminal, crypto toolkit,
          3D core and trace monitors, side by side. That rig does not fold down to a
          phone screen.
        </p>

        <div className="mobile-gate-hint">▸ reconnect from a desktop or laptop to jack in</div>

        <footer className="mobile-gate-footer dim">
          developed by <span className="home-credit">STROPHIC</span>
        </footer>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------- home */

const ABOUT_PARAGRAPHS = [
  'NEXUS PROTOCOL is a story-driven hacking simulator. Five years ago the Meridian ' +
    'Council handed the continental power grid to an AI called NEXUS. It has not ' +
    'failed once since — and that is exactly the problem. You are Wren Kovacs, the ' +
    'engineer nobody listened to, and the only way in is through twelve locked systems.',
  'Every lock is a real technique. The Caesar and Vigenère ciphers are the historical ' +
    'algorithms, SHA-256 and MD5 are computed from scratch in this tab, the RSA and ' +
    'Diffie-Hellman maths is the genuine maths — only the key sizes are shrunk until ' +
    'they are breakable in a browser. Beat a level and the codex explains what you ' +
    'just did and where it bites in the real world.',
  'Nothing here is an attack tool, and nothing leaves this tab: no accounts, no ' +
    'servers, no telemetry. Progress saves to your browser\'s local storage.',
]

const FEATURE_LINES: [string, string][] = [
  ['12 missions', 'ciphers, encodings, hashing, RSA, game theory — ending in a boss fight against NEXUS itself'],
  ['trace meter', 'wrong answers and hints push a 0–100 threat gauge; max it and the connection burns'],
  ['toolkit', 'an offline CyberChef-lite — decoders, brute-forcers, hash tools — one keypress away'],
  ['codex', 'every clear unlocks written entries on the real concepts behind the puzzle'],
]

export function HomeScreen({ onOpenCodex }: { onOpenCodex: () => void }) {
  const openMenu = useGame((s) => s.openMenu)
  const save = useGame((s) => s.save)
  const [aboutOpen, setAboutOpen] = useState(false)

  const cleared = LEVELS.filter((l) => save.records[l.id]?.completed).length

  return (
    <div className="page">
      <div className="page-inner home-screen">
        <header className="stack sm home-hero">
          <div className="title-sub">a hostile intelligence holds the grid</div>
          <h1 className="title-huge glitch-text">NEXUS PROTOCOL</h1>
          <p className="dim home-tagline">
            Break into a rogue AI's systems using real cryptography, hashing and game
            theory. Twelve locked systems. Every lock is a technique worth knowing.
          </p>
        </header>

        <div className="row wrap center">
          <button className="btn primary" type="button" onClick={openMenu} autoFocus>
            {cleared > 0 ? 'resume operation' : 'start operation'}
          </button>
          <button
            className="btn ghost"
            type="button"
            aria-expanded={aboutOpen}
            onClick={() => setAboutOpen((v) => !v)}
          >
            about this game
          </button>
          <button className="btn ghost" type="button" onClick={onOpenCodex}>
            codex
          </button>
        </div>

        {aboutOpen && (
          <div className="home-about enter">
            <Panel title="about this game">
              <div className="stack sm">
                {ABOUT_PARAGRAPHS.map((p, i) => (
                  <p key={i} style={{ margin: 0 }}>
                    {p}
                  </p>
                ))}
                <div className="about-features">
                  {FEATURE_LINES.map(([name, desc]) => (
                    <div className="about-feature" key={name}>
                      <span className="accent">{name}</span>
                      <span className="dim"> — {desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          </div>
        )}

        <footer className="home-footer">
          <div className="dim">
            developed by <span className="home-credit glitch-text">STROPHIC</span>
          </div>
          <div className="dim home-meta">
            v1.0.0 · runs entirely in your browser · progress saved locally
          </div>
        </footer>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------- menu */

export function MainMenu({ onOpenCodex }: { onOpenCodex: () => void }) {
  const save = useGame((s) => s.save)
  const beginLevel = useGame((s) => s.beginLevel)
  const openHome = useGame((s) => s.openHome)
  const resetProgress = useGame((s) => s.resetProgress)
  const [confirmReset, setConfirmReset] = useState(false)

  const cleared = LEVELS.filter((l) => save.records[l.id]?.completed).length

  return (
    <div className="page">
      <div className="page-inner">
        <header className="stack sm">
          <div className="title-sub">a hostile intelligence holds the grid</div>
          <h1 className="title-huge glitch-text">NEXUS PROTOCOL</h1>
          <p className="dim" style={{ maxWidth: 620 }}>
            Ten locked systems stand between you and the core. Every lock is a real
            technique — ciphers, hashes, public-key maths, strategy. NEXUS knows all of
            them. By the end, so will you.
          </p>
        </header>

        <div className="stat-grid">
          <Stat value={`${cleared}/${LEVELS.length}`} label="systems breached" />
          <Stat value={save.totalScore} label="total score" />
          <Stat value={save.unlockedCodex.length} label="codex entries" />
        </div>

        <div className="row wrap">
          <button
            className="btn primary"
            type="button"
            onClick={() => beginLevel(Math.min(save.highestUnlockedIndex, LEVELS.length))}
          >
            {cleared > 0 ? 'continue infiltration' : 'begin infiltration'}
          </button>
          <button className="btn ghost" type="button" onClick={onOpenCodex}>
            codex
          </button>
          <button className="btn ghost" type="button" onClick={openHome}>
            ‹ home
          </button>
          {confirmReset ? (
            <>
              <button
                className="btn danger"
                type="button"
                onClick={() => {
                  resetProgress()
                  setConfirmReset(false)
                }}
              >
                confirm wipe
              </button>
              <button className="btn ghost" type="button" onClick={() => setConfirmReset(false)}>
                cancel
              </button>
            </>
          ) : (
            <button className="btn ghost" type="button" onClick={() => setConfirmReset(true)}>
              wipe progress
            </button>
          )}
        </div>

        {ACTS.map((act) => {
          const levelsInAct = LEVELS.filter((l) => actForIndex(l.index).number === act.number)
          if (!levelsInAct.length) return null
          return (
            <div className="stack sm" key={act.number}>
              <div className="section-heading">
                act {act.number} — {act.name}
                <span className="dim" style={{ textTransform: 'none', letterSpacing: 0 }}>
                  {'  '}
                  {act.tagline}
                </span>
              </div>
              <div className="level-grid">
                {levelsInAct.map((level) => {
                  const record = save.records[level.id]
                  const locked = level.index > save.highestUnlockedIndex
                  return (
                    <button
                      key={level.id}
                      type="button"
                      disabled={locked}
                      className={`level-card ${record?.completed ? 'cleared' : ''} ${locked ? 'locked' : ''}`}
                      onClick={() => beginLevel(level.index)}
                    >
                      <span className="idx">
                        {String(level.index).padStart(2, '0')} · {level.id}
                        {record?.completed ? '  ✓' : ''}
                      </span>
                      <span className="name">{locked ? '████████' : level.codename}</span>
                      <span className="desc">{locked ? 'access denied' : level.title}</span>
                      <div className="row wrap" style={{ marginTop: 'auto', gap: 6 }}>
                        <span className={`difficulty ${level.difficulty}`}>{level.difficulty}</span>
                        {record?.completed ? (
                          <span className="tag accent">{record.score} pts</span>
                        ) : null}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}

      </div>
    </div>
  )
}

/* --------------------------------------------------------------- briefing */

export function Briefing() {
  const level = useCurrentLevel()
  const startPlaying = useGame((s) => s.startPlaying)
  const abortToMenu = useGame((s) => s.abortToMenu)

  if (!level) return null

  return (
    <div className="page">
      <div className="page-inner narrow enter">
        <div className="story-act">
          ACT {actForIndex(level.index).number} · {actForIndex(level.index).name} —{' '}
          {actForIndex(level.index).tagline}
        </div>
        <div className="title-sub">
          mission {String(level.index).padStart(2, '0')} of {LEVELS.length} ·{' '}
          <span className={`difficulty ${level.difficulty}`}>{level.difficulty}</span>
        </div>
        <h1 className="title-huge" style={{ fontSize: 40 }}>
          {level.codename}
        </h1>
        <p className="bright" style={{ fontSize: 15, margin: 0 }}>
          {level.title}
        </p>

        <div className="row wrap">
          {level.concepts.map((c) => (
            <Tag key={c} accent>
              {c}
            </Tag>
          ))}
        </div>

        <Panel title="mission briefing">
          <div className="stack sm">
            {level.briefing.map((line, i) => (
              <p key={i} style={{ margin: 0 }}>
                {line}
              </p>
            ))}
          </div>
        </Panel>

        <Panel title="intercepted transmission" className="ai-panel">
          <div className="stack sm">
            {level.aiIntro.map((line, i) => (
              <p key={i} className="ai-line" style={{ margin: 0 }}>
                {line}
              </p>
            ))}
          </div>
        </Panel>

        {level.timeLimitSec ? (
          <p className="warn" style={{ margin: 0 }}>
            ⚠ Active trace. You have roughly {level.timeLimitSec} seconds before NEXUS
            pinpoints this terminal.
          </p>
        ) : null}

        <div className="row">
          <button className="btn primary" type="button" onClick={startPlaying} autoFocus>
            jack in
          </button>
          <button className="btn ghost" type="button" onClick={abortToMenu}>
            abort
          </button>
        </div>
      </div>
    </div>
  )
}

/* --------------------------------------------------------------- debrief */

export function Debrief() {
  const level = useCurrentLevel()
  const score = useGame((s) => s.lastLevelScore)
  const timeMs = useGame((s) => s.lastLevelTimeMs)
  const hints = useGame((s) => s.hintsUsedThisLevel)
  const finishDebrief = useGame((s) => s.finishDebrief)
  const abortToMenu = useGame((s) => s.abortToMenu)

  if (!level) return null
  const isLast = level.index >= LEVELS.length

  return (
    <div className="page">
      <div className="page-inner enter">
        <div className="title-sub good">system breached</div>
        <h1 className="title-huge" style={{ fontSize: 42 }}>
          {level.codename} — CLEARED
        </h1>

        <div className="stat-grid">
          <Stat value={score} label="score" />
          <Stat value={`${(timeMs / 1000).toFixed(1)}s`} label="time" />
          <Stat value={hints} label="hints burned" />
        </div>

        <div className="section-heading">intel recovered</div>
        <div className="stack">
          {level.codex.map((entry) => (
            <CodexEntryCard key={entry.id} entry={entry} />
          ))}
        </div>

        <div className="row">
          <button className="btn primary" type="button" onClick={finishDebrief} autoFocus>
            {isLast ? 'confront the core' : 'next target'}
          </button>
          <button className="btn ghost" type="button" onClick={abortToMenu}>
            return to map
          </button>
        </div>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------------- traced */

export function Traced() {
  const retryLevel = useGame((s) => s.retryLevel)
  const abortToMenu = useGame((s) => s.abortToMenu)
  const aiLines = useGame((s) => s.aiLines)

  return (
    <div className="page">
      <div className="page-inner narrow enter" style={{ textAlign: 'center' }}>
        <h1 className="endgame-title bad glitch-text">TRACE COMPLETE</h1>
        <p className="dim">
          NEXUS resolved your position. The terminal is burned — but you were never the
          only route in. Rotate to a clean node and go again.
        </p>
        <Panel title="nexus" className="ai-panel">
          <div className="stack sm">
            {aiLines.map((line, i) => (
              <p key={i} className="ai-line" style={{ margin: 0 }}>
                {line}
              </p>
            ))}
          </div>
        </Panel>
        <div className="row center">
          <button className="btn primary" type="button" onClick={retryLevel} autoFocus>
            reconnect
          </button>
          <button className="btn ghost" type="button" onClick={abortToMenu}>
            return to map
          </button>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- endgame */

export function Endgame() {
  const save = useGame((s) => s.save)
  const abortToMenu = useGame((s) => s.abortToMenu)

  const stats = useMemo(() => {
    const records = Object.values(save.records)
    const totalTime = records.reduce((acc, r) => acc + r.bestTimeMs, 0)
    const totalHints = records.reduce((acc, r) => acc + r.hintsUsed, 0)
    return { totalTime, totalHints, count: records.length }
  }, [save.records])

  return (
    <div className="page">
      <div className="page-inner enter" style={{ textAlign: 'center' }}>
        <div className="title-sub good">core integrity: zero</div>
        <h1 className="endgame-title good">NEXUS OFFLINE</h1>
        <p className="dim" style={{ maxWidth: 640, margin: '0 auto' }}>
          The grid is quiet. Somewhere in the logs there is a final line, timestamped one
          second before shutdown: <em>"you learned faster than i predicted. that was my error,
          not yours."</em>
        </p>

        <div className="stat-grid">
          <Stat value={save.totalScore} label="final score" />
          <Stat value={`${(stats.totalTime / 1000 / 60).toFixed(1)}m`} label="total time" />
          <Stat value={stats.totalHints} label="hints burned" />
          <Stat value={save.unlockedCodex.length} label="codex complete" />
        </div>

        <p className="dim" style={{ fontSize: 12 }}>
          Everything you just used is real. The ciphers are the historical algorithms, the
          hashes are computed in this tab, the RSA maths is the same maths — only the key
          sizes were made small enough to break by hand. Go find a CTF.
        </p>

        <div className="row center">
          <button className="btn primary" type="button" onClick={abortToMenu} autoFocus>
            return to map
          </button>
        </div>
      </div>
    </div>
  )
}

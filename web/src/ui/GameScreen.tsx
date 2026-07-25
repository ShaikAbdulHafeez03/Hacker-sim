import { useEffect, useMemo, useState } from 'react'
import { LEVELS } from '@/engine/registry'
import { levelSeed, makeLevelApi, useCurrentLevel, useGame } from '@/engine/store'
import type { ToolTab } from '@/engine/types'
import { AIPanel, HintPanel, TraceMeter } from './Hud'
import { Terminal } from './Terminal'
import { TAB_LABELS, Toolkit } from './Toolkit'
import { Tutorial } from './Tutorial'

/** Drives passive trace gain on timed levels. */
function useTraceClock() {
  const phase = useGame((s) => s.phase)
  const tickTrace = useGame((s) => s.tickTrace)

  useEffect(() => {
    if (phase !== 'playing') return
    let last = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      tickTrace((now - last) / 1000)
      last = now
    }, 250)
    return () => window.clearInterval(id)
  }, [phase, tickTrace])
}

export function GameScreen() {
  const level = useCurrentLevel()
  const runSeed = useGame((s) => s.save.runSeed)
  const abortToMenu = useGame((s) => s.abortToMenu)
  const seenTutorial = useGame((s) => s.save.seenTutorial)
  const markTutorialSeen = useGame((s) => s.markTutorialSeen)
  const [toolkitOpen, setToolkitOpen] = useState(false)
  const [toolkitTab, setToolkitTab] = useState<ToolTab>('freq')
  const [tutorialOpen, setTutorialOpen] = useState(!seenTutorial)

  const openToolkit = (tab: ToolTab) => {
    setToolkitTab(tab)
    setToolkitOpen(true)
  }

  const closeTutorial = () => {
    setTutorialOpen(false)
    markTutorialSeen()
  }

  useTraceClock()

  const seed = level ? levelSeed(runSeed, level.id) : 0
  // Stable across re-renders so levels can safely use `api` in effect deps.
  const api = useMemo(() => makeLevelApi(seed), [seed])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (typing) return
      if (event.key === 't' || event.key === 'T') setToolkitOpen((open) => !open)
      if (event.key === 'Escape') setToolkitOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!level) return null
  const LevelComponent = level.Component

  return (
    <>
      <header className="topbar">
        <span className="brand">NEXUS</span>
        <span className="crumb">
          {String(level.index).padStart(2, '0')}/{LEVELS.length} · {level.codename} ·{' '}
          <span className={`difficulty ${level.difficulty}`}>{level.difficulty}</span>
        </span>
        <div className="grow" />
        <TraceMeter />
        <button className="btn ghost small" type="button" onClick={() => setTutorialOpen(true)}>
          help
        </button>
        <button className="btn primary small" type="button" onClick={() => openToolkit('freq')}>
          ⚒ toolkit [T]
        </button>
        <button className="btn ghost small" type="button" onClick={abortToMenu}>
          disconnect
        </button>
      </header>

      <div className="workspace">
        <div className="stage panel">
          <div className="panel-title">
            <span>
              {level.codename}
              <span className="sub"> {level.title}</span>
            </span>
          </div>
          <div className="panel-body">
            {level.tools?.length ? (
              <div className="row wrap" style={{ marginBottom: 14, gap: 8 }}>
                <span className="field-label" style={{ margin: 0 }}>
                  instruments for this mission —
                </span>
                {level.tools.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    className="tool-chip"
                    onClick={() => openToolkit(tab)}
                  >
                    {TAB_LABELS[tab]}
                  </button>
                ))}
              </div>
            ) : null}
            <LevelComponent api={api} seed={seed} />
          </div>
        </div>

        <div className="side">
          <AIPanel />
          <HintPanel />
        </div>

        <div className="term">
          <Terminal />
        </div>
      </div>

      {toolkitOpen && (
        <Toolkit key={toolkitTab} initialTab={toolkitTab} onClose={() => setToolkitOpen(false)} />
      )}
      {tutorialOpen && <Tutorial onClose={closeTutorial} />}
    </>
  )
}

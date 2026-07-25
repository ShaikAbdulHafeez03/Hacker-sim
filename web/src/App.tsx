import { useEffect, useState } from 'react'
import { Backdrop } from '@/three/Backdrop'
import type { SceneMood } from '@/three/scene'
import { useGame } from '@/engine/store'
import { Codex } from '@/ui/Codex'
import { GameScreen } from '@/ui/GameScreen'
import { StoryScreen } from '@/ui/StoryScreen'
import {
  BootScreen,
  Briefing,
  Debrief,
  Endgame,
  HomeScreen,
  MainMenu,
  MobileGate,
  Traced,
  useIsMobileDevice,
} from '@/ui/screens'

function moodForPhase(phase: string, trace: number): SceneMood {
  switch (phase) {
    case 'boot':
      return 'boot'
    case 'traced':
      return 'defeat'
    case 'debrief':
    case 'endgame':
      return 'victory'
    case 'playing':
      if (trace > 72) return 'critical'
      if (trace > 38) return 'alert'
      return 'idle'
    default:
      return 'idle'
  }
}

export default function App() {
  const phase = useGame((s) => s.phase)
  const trace = useGame((s) => s.trace)
  const glitchKey = useGame((s) => s.glitchKey)
  const crtEffect = useGame((s) => s.save.settings.crtEffect)
  const pendingBeat = useGame((s) => s.pendingBeat)
  const advanceStory = useGame((s) => s.advanceStory)
  const [codexOpen, setCodexOpen] = useState(false)
  const isMobile = useIsMobileDevice()

  const mood = moodForPhase(phase, trace)

  // Threat colour drives the entire CSS accent system.
  useEffect(() => {
    const threat = mood === 'critical' || mood === 'defeat' ? 'critical' : mood === 'alert' ? 'alert' : 'calm'
    document.body.dataset.threat = threat
  }, [mood])

  // Glitch flash: remount a one-shot element whenever the counter changes.
  const [flashKey, setFlashKey] = useState(0)
  useEffect(() => {
    if (glitchKey === 0) return
    setFlashKey(glitchKey)
    const timer = window.setTimeout(() => setFlashKey(0), 440)
    return () => window.clearTimeout(timer)
  }, [glitchKey])

  return (
    <div className="app-root">
      <Backdrop
        className="backdrop-layer"
        mood={mood}
        intensity={Math.min(1, trace / 100)}
        pulseKey={glitchKey}
      />

      <div className="app-content">
        {isMobile ? (
          <MobileGate />
        ) : codexOpen ? (
          <Codex onBack={() => setCodexOpen(false)} />
        ) : (
          <>
            {phase === 'boot' && <BootScreen />}
            {phase === 'home' && <HomeScreen onOpenCodex={() => setCodexOpen(true)} />}
            {phase === 'menu' && <MainMenu onOpenCodex={() => setCodexOpen(true)} />}
            {phase === 'story' && pendingBeat && (
              <StoryScreen beat={pendingBeat} onDone={advanceStory} />
            )}
            {phase === 'briefing' && <Briefing />}
            {phase === 'playing' && <GameScreen />}
            {phase === 'debrief' && <Debrief />}
            {phase === 'traced' && <Traced />}
            {phase === 'endgame' && <Endgame />}
          </>
        )}
      </div>

      {crtEffect && <div className="crt-overlay" />}
      {flashKey > 0 && <div className="glitch-flash" key={flashKey} />}
    </div>
  )
}

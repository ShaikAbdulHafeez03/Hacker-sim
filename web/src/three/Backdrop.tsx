import { useEffect, useRef } from 'react'
import { createBackdrop, type BackdropHandle, type SceneMood } from './scene'

export interface BackdropProps {
  mood: SceneMood
  /** 0..1 trace level — drives speed, jitter and colour heat. */
  intensity: number
  /** Increment to trigger a glitch burst. */
  pulseKey?: number
  className?: string
}

/**
 * Mounts the three.js scene once and drives it through its imperative handle.
 * The scene is never recreated on prop changes — React only sends it messages.
 */
export function Backdrop({ mood, intensity, pulseKey = 0, className }: BackdropProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<BackdropHandle | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const handle = createBackdrop(container)
    handleRef.current = handle
    return () => {
      handle.dispose()
      handleRef.current = null
    }
  }, [])

  useEffect(() => {
    handleRef.current?.setMood(mood)
  }, [mood])

  useEffect(() => {
    handleRef.current?.setIntensity(intensity)
  }, [intensity])

  const firstPulse = useRef(true)
  useEffect(() => {
    if (firstPulse.current) {
      firstPulse.current = false
      return
    }
    handleRef.current?.pulse()
  }, [pulseKey])

  return (
    <div
      ref={containerRef}
      className={className}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
    />
  )
}

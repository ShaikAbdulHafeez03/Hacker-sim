import { useEffect, useRef } from 'react'
import { createArtifact, type ArtifactFace, type ArtifactHandle } from '@/three/artifact'

export interface Artifact3DProps {
  faces: ArtifactFace[]
  solved: string[]
  /** increment to flash `rejectedFace` red */
  rejectKey?: number
  rejectedFace?: string | null
  onFaceClick(faceId: string): void
  onFaceFocus(faceId: string | null): void
  height?: number
}

/**
 * Mounts the artifact scene once and forwards updates through its handle.
 * Callbacks live in refs so the scene never needs rebuilding when a parent
 * re-renders — rebuilding would lose the player's rotation mid-inspection.
 */
export function Artifact3D({
  faces,
  solved,
  rejectKey = 0,
  rejectedFace,
  onFaceClick,
  onFaceFocus,
  height = 320,
}: Artifact3DProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<ArtifactHandle | null>(null)

  const clickRef = useRef(onFaceClick)
  clickRef.current = onFaceClick
  const focusRef = useRef(onFaceFocus)
  focusRef.current = onFaceFocus
  const facesRef = useRef(faces)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const handle = createArtifact(container, {
      faces: facesRef.current,
      onFaceClick: (id) => clickRef.current(id),
      onFaceFocus: (id) => focusRef.current(id),
    })
    handleRef.current = handle
    return () => {
      handle.dispose()
      handleRef.current = null
    }
  }, [])

  useEffect(() => {
    handleRef.current?.setSolved(solved)
  }, [solved])

  const firstReject = useRef(true)
  useEffect(() => {
    if (firstReject.current) {
      firstReject.current = false
      return
    }
    if (rejectedFace) handleRef.current?.reject(rejectedFace)
    // rejectedFace alone should not re-fire; the key is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rejectKey])

  return (
    <div
      ref={containerRef}
      className="artifact-stage"
      style={{ height, position: 'relative', width: '100%' }}
    />
  )
}

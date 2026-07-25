import * as THREE from 'three'

/**
 * Vance's key: a machined steel cube the player rotates by hand to read its six
 * engraved faces, then presses in sequence.
 *
 * Face textures are drawn at runtime on a 2D canvas — no image or font assets —
 * so the whole prop is self-contained. Imperative and framework-agnostic; React
 * only mounts it and forwards clicks.
 */

export interface ArtifactFace {
  id: string
  /** short engraved token, e.g. '0x2F' */
  glyph: string
  /** caption engraved beneath the glyph */
  caption: string
}

export interface ArtifactOptions {
  faces: ArtifactFace[]
  onFaceClick(faceId: string): void
  /** fires when the face most directly facing the camera changes */
  onFaceFocus(faceId: string | null): void
}

export interface ArtifactHandle {
  setSolved(faceIds: string[]): void
  reject(faceId: string): void
  focusFace(faceId: string): void
  dispose(): void
}

const NOOP: ArtifactHandle = {
  setSolved: () => {},
  reject: () => {},
  focusFace: () => {},
  dispose: () => {},
}

/** BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z. */
const FACE_NORMALS = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
]

/** Rotations that bring each face toward the camera (+Z). */
const FACE_ROTATIONS: [number, number][] = [
  [0, -Math.PI / 2],
  [0, Math.PI / 2],
  [Math.PI / 2, 0],
  [-Math.PI / 2, 0],
  [0, 0],
  [0, Math.PI],
]

const MONO = "ui-monospace, 'Cascadia Code', Consolas, 'Courier New', monospace"

function drawFaceTexture(face: ArtifactFace): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  // Brushed gunmetal base.
  const base = ctx.createLinearGradient(0, 0, size, size)
  base.addColorStop(0, '#242b31')
  base.addColorStop(0.5, '#1a1f24')
  base.addColorStop(1, '#282f36')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, size, size)

  // Machining grain.
  ctx.strokeStyle = 'rgba(255,255,255,0.03)'
  ctx.lineWidth = 1
  for (let y = 0; y < size; y += 3) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(size, y + (Math.sin(y * 0.35) * 2))
    ctx.stroke()
  }

  // Etched border.
  ctx.strokeStyle = 'rgba(0,255,156,0.28)'
  ctx.lineWidth = 4
  ctx.strokeRect(28, 28, size - 56, size - 56)
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'
  ctx.lineWidth = 2
  ctx.strokeRect(36, 36, size - 72, size - 72)

  // Corner rivets.
  for (const [x, y] of [
    [58, 58],
    [size - 58, 58],
    [58, size - 58],
    [size - 58, size - 58],
  ]) {
    ctx.beginPath()
    ctx.arc(x, y, 9, 0, Math.PI * 2)
    ctx.fillStyle = '#0d1114'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'
    ctx.lineWidth = 2
    ctx.stroke()
  }

  // Concentric machining arcs behind the glyph.
  ctx.strokeStyle = 'rgba(0,255,156,0.07)'
  ctx.lineWidth = 2
  for (let r = 90; r < 220; r += 22) {
    ctx.beginPath()
    ctx.arc(size / 2, size / 2 - 20, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  // The glyph, engraved: dark cut plus a lit edge.
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `bold 132px ${MONO}`
  ctx.fillStyle = '#05080a'
  ctx.fillText(face.glyph, size / 2 + 3, size / 2 - 20 + 3)
  ctx.fillStyle = '#00ff9c'
  ctx.shadowColor = 'rgba(0,255,156,0.85)'
  ctx.shadowBlur = 26
  ctx.fillText(face.glyph, size / 2, size / 2 - 20)
  ctx.shadowBlur = 0

  // Caption, wrapped to two lines if needed.
  ctx.font = `500 40px ${MONO}`
  ctx.fillStyle = 'rgba(190, 235, 220, 0.86)'
  const words = face.caption.split(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width > size - 130 && line) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }
  if (line) lines.push(line)
  lines.slice(0, 2).forEach((text, i) => {
    ctx.fillText(text, size / 2, size / 2 + 118 + i * 46)
  })

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function createArtifact(container: HTMLElement, options: ArtifactOptions): ArtifactHandle {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  } catch {
    return NOOP
  }

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  const width = () => container.clientWidth || 1
  const height = () => container.clientHeight || 1

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(width(), height())
  renderer.setClearColor(0x000000, 0)
  container.appendChild(renderer.domElement)
  container.style.touchAction = 'none'

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(42, width() / height(), 0.1, 100)
  camera.position.set(0, 0, 7.4)

  scene.add(new THREE.AmbientLight(0xffffff, 0.55))
  const keyLight = new THREE.PointLight(0x9fffe0, 90, 40)
  keyLight.position.set(6, 7, 9)
  scene.add(keyLight)
  const rimLight = new THREE.PointLight(0xffc98a, 55, 40)
  rimLight.position.set(-7, -4, 5)
  scene.add(rimLight)

  const geometry = new THREE.BoxGeometry(3, 3, 3)
  const textures = options.faces.slice(0, 6).map(drawFaceTexture)
  const materials = textures.map(
    (map) =>
      new THREE.MeshStandardMaterial({
        map,
        roughness: 0.42,
        metalness: 0.8,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 1,
      }),
  )
  const cube = new THREE.Mesh(geometry, materials)
  scene.add(cube)

  // Faint containment cage so the block reads as an object under inspection.
  const cage = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(3.5, 3.5, 3.5)),
    new THREE.LineBasicMaterial({ color: 0x00ff9c, transparent: true, opacity: 0.14 }),
  )
  scene.add(cage)

  /* ------------------------------------------------------------- state */

  const faceIds = options.faces.slice(0, 6).map((f) => f.id)
  let solved: string[] = []
  let hovered = -1
  let focused: string | null = null
  const rejectTimers = new Map<number, number>()

  let velocityX = 0
  let velocityY = 0
  let dragging = false
  let pointerDownAt = { x: 0, y: 0 }
  let lastPointer = { x: 0, y: 0 }
  let moved = 0
  let targetRotation: { x: number; y: number } | null = null

  cube.rotation.set(-0.32, 0.62, 0)

  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()

  const faceIndexAt = (clientX: number, clientY: number): number => {
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hit = raycaster.intersectObject(cube, false)[0]
    // On a multi-material mesh the hit face carries the material slot, which is
    // exactly the face index for a BoxGeometry.
    return hit?.face ? hit.face.materialIndex : -1
  }

  /* ------------------------------------------------------------ input */

  const onPointerDown = (event: PointerEvent) => {
    dragging = true
    moved = 0
    pointerDownAt = { x: event.clientX, y: event.clientY }
    lastPointer = { x: event.clientX, y: event.clientY }
    targetRotation = null
    container.style.cursor = 'grabbing'
    renderer.domElement.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: PointerEvent) => {
    if (dragging) {
      const dx = event.clientX - lastPointer.x
      const dy = event.clientY - lastPointer.y
      lastPointer = { x: event.clientX, y: event.clientY }
      moved += Math.abs(dx) + Math.abs(dy)
      cube.rotation.y += dx * 0.008
      cube.rotation.x += dy * 0.008
      velocityY = dx * 0.008
      velocityX = dy * 0.008
      return
    }
    const index = faceIndexAt(event.clientX, event.clientY)
    if (index !== hovered) {
      hovered = index
      container.style.cursor = index >= 0 ? 'grab' : 'default'
    }
  }

  const onPointerUp = (event: PointerEvent) => {
    if (!dragging) return
    dragging = false
    container.style.cursor = 'grab'
    try {
      renderer.domElement.releasePointerCapture(event.pointerId)
    } catch {
      /* pointer already released */
    }

    const distance =
      Math.abs(event.clientX - pointerDownAt.x) + Math.abs(event.clientY - pointerDownAt.y)
    // A click, not a drag.
    if (distance < 5 && moved < 5) {
      const index = faceIndexAt(event.clientX, event.clientY)
      if (index >= 0 && index < faceIds.length) options.onFaceClick(faceIds[index])
    }
  }

  renderer.domElement.addEventListener('pointerdown', onPointerDown)
  renderer.domElement.addEventListener('pointermove', onPointerMove)
  renderer.domElement.addEventListener('pointerup', onPointerUp)
  renderer.domElement.addEventListener('pointercancel', onPointerUp)

  /* ------------------------------------------------------------- loop */

  let rafId = 0
  let disposed = false
  const clock = new THREE.Clock()

  const animate = () => {
    if (disposed) return
    rafId = requestAnimationFrame(animate)
    const delta = Math.min(clock.getDelta(), 0.1)
    const time = clock.getElapsedTime()

    if (targetRotation) {
      cube.rotation.x += (targetRotation.x - cube.rotation.x) * Math.min(1, delta * 6)
      cube.rotation.y += (targetRotation.y - cube.rotation.y) * Math.min(1, delta * 6)
      if (
        Math.abs(targetRotation.x - cube.rotation.x) < 0.005 &&
        Math.abs(targetRotation.y - cube.rotation.y) < 0.005
      ) {
        targetRotation = null
      }
    } else if (!dragging) {
      // Inertia, then a slow idle turn so the object never looks frozen.
      cube.rotation.y += velocityY
      cube.rotation.x += velocityX
      velocityY *= 0.94
      velocityX *= 0.94
      if (!reducedMotion && Math.abs(velocityY) < 0.0006) {
        cube.rotation.y += delta * 0.12
      }
    }

    cage.rotation.copy(cube.rotation)
    cage.scale.setScalar(1 + Math.sin(time * 1.4) * 0.012)

    // Face emphasis: solved rim, hover lift, rejection flash.
    materials.forEach((material, i) => {
      const id = faceIds[i]
      const isSolved = solved.includes(id)
      const isRejecting = rejectTimers.has(i)
      let colour = 0x000000
      let intensity = 0
      if (isRejecting) {
        colour = 0xff2d55
        intensity = 0.85
      } else if (isSolved) {
        colour = 0x00ff9c
        intensity = 0.32
      } else if (hovered === i && !dragging) {
        colour = 0x22d3ee
        intensity = 0.16
      }
      material.emissive.setHex(colour)
      material.emissiveIntensity = intensity
    })

    // Report which face is pointing at the camera.
    const toCamera = new THREE.Vector3(0, 0, 1)
    let best = -1
    let bestDot = 0.55
    FACE_NORMALS.forEach((normal, i) => {
      const world = normal.clone().applyEuler(cube.rotation)
      const dot = world.dot(toCamera)
      if (dot > bestDot) {
        bestDot = dot
        best = i
      }
    })
    const nextFocused = best >= 0 ? faceIds[best] : null
    if (nextFocused !== focused) {
      focused = nextFocused
      options.onFaceFocus(focused)
    }

    renderer.render(scene, camera)
  }
  rafId = requestAnimationFrame(animate)

  const resize = () => {
    renderer.setSize(width(), height())
    camera.aspect = width() / height()
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(container)

  return {
    setSolved(ids) {
      solved = [...ids]
    },
    reject(faceId) {
      const index = faceIds.indexOf(faceId)
      if (index < 0) return
      const existing = rejectTimers.get(index)
      if (existing) window.clearTimeout(existing)
      rejectTimers.set(
        index,
        window.setTimeout(() => rejectTimers.delete(index), 500),
      )
    },
    focusFace(faceId) {
      const index = faceIds.indexOf(faceId)
      if (index < 0) return
      const [x, y] = FACE_ROTATIONS[index]
      targetRotation = { x, y }
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(rafId)
      observer.disconnect()
      for (const timer of rejectTimers.values()) window.clearTimeout(timer)
      rejectTimers.clear()

      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      renderer.domElement.removeEventListener('pointercancel', onPointerUp)

      geometry.dispose()
      for (const material of materials) material.dispose()
      for (const texture of textures) texture.dispose()
      cage.geometry.dispose()
      ;(cage.material as THREE.Material).dispose()
      renderer.dispose()

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    },
  }
}

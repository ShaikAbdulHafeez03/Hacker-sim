import * as THREE from 'three'

/**
 * The 3D layer that sits behind the whole UI.
 *
 * Three elements: digital rain falling through depth, the NEXUS core (the AI's
 * face, watching), and a grid floor scrolling toward the camera. Everything is
 * built from three.js primitives and shaders — no external assets, no addons,
 * so the bundle stays self-contained.
 *
 * Deliberately imperative and framework-agnostic: React only mounts and
 * disposes it, and never re-renders it.
 */

export type SceneMood = 'boot' | 'idle' | 'alert' | 'critical' | 'victory' | 'defeat'

export interface BackdropHandle {
  setMood(mood: SceneMood): void
  /** 0..1 — how close the AI is to tracing the player. */
  setIntensity(intensity: number): void
  /** One-off glitch burst, e.g. on a wrong answer. */
  pulse(): void
  dispose(): void
}

interface MoodProfile {
  primary: THREE.Color
  secondary: THREE.Color
  /** rain fall speed multiplier */
  speed: number
  /** core rotation multiplier */
  spin: number
  /** overall brightness */
  brightness: number
  fogDensity: number
}

const MOODS: Record<SceneMood, MoodProfile> = {
  boot: {
    primary: new THREE.Color('#0a5c3f'),
    secondary: new THREE.Color('#0d3b4a'),
    speed: 0.35,
    spin: 0.15,
    brightness: 0.35,
    fogDensity: 0.05,
  },
  idle: {
    primary: new THREE.Color('#00ff9c'),
    secondary: new THREE.Color('#22d3ee'),
    speed: 1,
    spin: 1,
    brightness: 1,
    fogDensity: 0.032,
  },
  alert: {
    primary: new THREE.Color('#ffb020'),
    secondary: new THREE.Color('#ff7a1a'),
    speed: 1.9,
    spin: 2.1,
    brightness: 1.25,
    fogDensity: 0.028,
  },
  critical: {
    primary: new THREE.Color('#ff2d55'),
    secondary: new THREE.Color('#ff4dd8'),
    speed: 3.2,
    spin: 3.6,
    brightness: 1.5,
    fogDensity: 0.024,
  },
  victory: {
    primary: new THREE.Color('#8bfff0'),
    secondary: new THREE.Color('#ffffff'),
    speed: 1.4,
    spin: 0.6,
    brightness: 1.7,
    fogDensity: 0.02,
  },
  defeat: {
    primary: new THREE.Color('#8c0f24'),
    secondary: new THREE.Color('#3a0410'),
    speed: 0.12,
    spin: 0.08,
    brightness: 0.55,
    fogDensity: 0.07,
  },
}

const RAIN_COUNT = 2600
const NOOP_HANDLE: BackdropHandle = {
  setMood: () => {},
  setIntensity: () => {},
  pulse: () => {},
  dispose: () => {},
}

/* --------------------------------------------------------------- shaders */

const RAIN_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uSize;
  uniform float uGlitch;
  attribute float aSpeed;
  attribute float aOffset;
  attribute float aTone;
  varying float vFade;
  varying float vTone;

  void main() {
    vec3 pos = position;

    // Fall along Y and wrap, so the column never runs out of glyphs.
    float span = 90.0;
    float fall = mod(aOffset + uTime * uSpeed * aSpeed, span);
    pos.y = 45.0 - fall;

    // Glitch bursts scatter the columns sideways for a moment.
    pos.x += sin(uTime * 9.0 + aOffset * 12.0) * uGlitch * 2.4;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    // Head of each column is brightest, tail fades out.
    vFade = 1.0 - smoothstep(0.0, span, fall);
    vTone = aTone;
    gl_PointSize = uSize * (34.0 / -mv.z);
  }
`

const RAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform float uBrightness;
  varying float vFade;
  varying float vTone;

  void main() {
    // Square-ish glyph rather than a round sprite — reads as text, not dust.
    vec2 uv = gl_PointCoord - 0.5;
    float glyph = step(abs(uv.x), 0.30) * step(abs(uv.y), 0.42);
    if (glyph < 0.5) discard;

    vec3 tint = mix(uPrimary, uSecondary, vTone);
    float alpha = vFade * vFade * 0.85;
    gl_FragColor = vec4(tint * uBrightness, alpha);
  }
`

const GRID_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const GRID_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform vec3 uPrimary;
  uniform float uBrightness;
  varying vec2 vUv;

  float line(float coord, float width) {
    float g = abs(fract(coord) - 0.5);
    return 1.0 - smoothstep(0.0, width, g);
  }

  void main() {
    // Scroll toward the camera.
    vec2 uv = vUv * vec2(34.0, 34.0);
    uv.y += uTime * uSpeed * 1.4;

    float grid = max(line(uv.x, 0.035), line(uv.y, 0.035));

    // Fade out toward the horizon so the plane has no visible edge.
    float depth = smoothstep(1.0, 0.24, vUv.y);
    float alpha = grid * depth * 0.34 * uBrightness;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uPrimary, alpha);
  }
`

/* ------------------------------------------------------------ the scene */

export function createBackdrop(container: HTMLElement): BackdropHandle {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' })
  } catch {
    // No WebGL (old hardware, blocked context). The game is fully playable
    // without the backdrop, so fail silently rather than taking the app down.
    return NOOP_HANDLE
  }

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const motionScale = reducedMotion ? 0.15 : 1

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(container.clientWidth || 1, container.clientHeight || 1)
  renderer.setClearColor(0x000000, 0)
  container.appendChild(renderer.domElement)

  const scene = new THREE.Scene()
  const fog = new THREE.FogExp2(0x02060a, MOODS.idle.fogDensity)
  scene.fog = fog

  const camera = new THREE.PerspectiveCamera(
    62,
    (container.clientWidth || 1) / (container.clientHeight || 1),
    0.1,
    260,
  )
  camera.position.set(0, 1.6, 26)

  /* ------------------------------------------------------------ rain */

  const rainGeometry = new THREE.BufferGeometry()
  const positions = new Float32Array(RAIN_COUNT * 3)
  const speeds = new Float32Array(RAIN_COUNT)
  const offsets = new Float32Array(RAIN_COUNT)
  const tones = new Float32Array(RAIN_COUNT)

  for (let i = 0; i < RAIN_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 120
    positions[i * 3 + 1] = 0
    positions[i * 3 + 2] = -Math.random() * 140 + 12
    speeds[i] = 0.5 + Math.random() * 1.9
    offsets[i] = Math.random() * 90
    tones[i] = Math.random()
  }

  rainGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  rainGeometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1))
  rainGeometry.setAttribute('aOffset', new THREE.BufferAttribute(offsets, 1))
  rainGeometry.setAttribute('aTone', new THREE.BufferAttribute(tones, 1))

  const rainMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 4.5 },
      uSize: { value: 5.5 },
      uGlitch: { value: 0 },
      uPrimary: { value: MOODS.idle.primary.clone() },
      uSecondary: { value: MOODS.idle.secondary.clone() },
      uBrightness: { value: 1 },
    },
    vertexShader: RAIN_VERTEX,
    fragmentShader: RAIN_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const rain = new THREE.Points(rainGeometry, rainMaterial)
  scene.add(rain)

  /* ------------------------------------------------------ nexus core */

  const core = new THREE.Group()
  core.position.set(0, 2.5, -34)

  const outerGeometry = new THREE.IcosahedronGeometry(7, 1)
  const outerMaterial = new THREE.MeshBasicMaterial({
    color: MOODS.idle.primary.clone(),
    wireframe: true,
    transparent: true,
    opacity: 0.62,
  })
  const outerShell = new THREE.Mesh(outerGeometry, outerMaterial)
  core.add(outerShell)

  const innerGeometry = new THREE.IcosahedronGeometry(4.1, 0)
  const innerMaterial = new THREE.MeshBasicMaterial({
    color: MOODS.idle.secondary.clone(),
    wireframe: true,
    transparent: true,
    opacity: 0.5,
  })
  const innerShell = new THREE.Mesh(innerGeometry, innerMaterial)
  core.add(innerShell)

  // Solid heart, so the wireframes read as shells around something.
  const heartGeometry = new THREE.IcosahedronGeometry(1.9, 2)
  const heartMaterial = new THREE.MeshBasicMaterial({
    color: MOODS.idle.primary.clone(),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const heart = new THREE.Mesh(heartGeometry, heartMaterial)
  core.add(heart)

  scene.add(core)

  /* ------------------------------------------------------ grid floor */

  const gridGeometry = new THREE.PlaneGeometry(300, 300, 1, 1)
  const gridMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 1 },
      uPrimary: { value: MOODS.idle.primary.clone() },
      uBrightness: { value: 1 },
    },
    vertexShader: GRID_VERTEX,
    fragmentShader: GRID_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const grid = new THREE.Mesh(gridGeometry, gridMaterial)
  grid.rotation.x = -Math.PI / 2
  grid.position.y = -9
  scene.add(grid)

  /* ------------------------------------------------ animation state */

  let mood: SceneMood = 'boot'
  let intensity = 0
  let glitch = 0
  let disposed = false
  let rafId = 0

  // Everything visual is lerped toward the target profile so mood changes
  // bleed in over ~0.6s rather than snapping.
  const current: MoodProfile = {
    primary: MOODS.boot.primary.clone(),
    secondary: MOODS.boot.secondary.clone(),
    speed: MOODS.boot.speed,
    spin: MOODS.boot.spin,
    brightness: MOODS.boot.brightness,
    fogDensity: MOODS.boot.fogDensity,
  }

  const clock = new THREE.Clock()

  const animate = () => {
    if (disposed) return
    rafId = requestAnimationFrame(animate)

    const delta = Math.min(clock.getDelta(), 0.1)
    const time = clock.getElapsedTime()
    const target = MOODS[mood]
    // ~0.6s to converge, frame-rate independent.
    const blend = 1 - Math.exp(-delta / 0.18)

    current.primary.lerp(target.primary, blend)
    current.secondary.lerp(target.secondary, blend)
    current.speed += (target.speed - current.speed) * blend
    current.spin += (target.spin - current.spin) * blend
    current.brightness += (target.brightness - current.brightness) * blend
    current.fogDensity += (target.fogDensity - current.fogDensity) * blend

    glitch = Math.max(0, glitch - delta / 0.4)
    const heat = 1 + intensity * 1.8

    fog.density = current.fogDensity
    fog.color.copy(current.primary).multiplyScalar(0.06)

    // rain
    rainMaterial.uniforms.uTime.value = time
    rainMaterial.uniforms.uSpeed.value = 4.5 * current.speed * heat * motionScale
    rainMaterial.uniforms.uGlitch.value = glitch
    rainMaterial.uniforms.uBrightness.value = current.brightness
    ;(rainMaterial.uniforms.uPrimary.value as THREE.Color).copy(current.primary)
    ;(rainMaterial.uniforms.uSecondary.value as THREE.Color).copy(current.secondary)

    // grid
    gridMaterial.uniforms.uTime.value = time
    gridMaterial.uniforms.uSpeed.value = current.speed * heat * motionScale
    gridMaterial.uniforms.uBrightness.value = current.brightness
    ;(gridMaterial.uniforms.uPrimary.value as THREE.Color).copy(current.primary)

    // core — counter-rotating shells, breathing, jittering under pressure
    const spin = current.spin * motionScale
    outerShell.rotation.y += delta * 0.14 * spin
    outerShell.rotation.x += delta * 0.05 * spin
    innerShell.rotation.y -= delta * 0.26 * spin
    innerShell.rotation.z += delta * 0.11 * spin

    const breathe = 1 + Math.sin(time * (1.1 + intensity * 2.4)) * (0.045 + intensity * 0.05)
    outerShell.scale.setScalar(breathe)
    heart.scale.setScalar(1 + Math.sin(time * 2.6) * 0.16 + glitch * 0.5)

    const jitter = (intensity * 0.5 + glitch) * 0.9
    core.position.x = Math.sin(time * 17) * jitter
    core.position.y = 2.5 + Math.cos(time * 13) * jitter

    outerMaterial.color.copy(current.primary)
    innerMaterial.color.copy(current.secondary)
    heartMaterial.color.copy(current.primary)
    heartMaterial.opacity = 0.6 + current.brightness * 0.25

    // camera drift + shake, so the frame is never quite still
    const drift = motionScale
    camera.position.x = Math.sin(time * 0.16) * 2.4 * drift + (Math.random() - 0.5) * glitch * 1.6
    camera.position.y = 1.6 + Math.cos(time * 0.21) * 1.1 * drift
    camera.lookAt(0, 1.5, -34)

    renderer.render(scene, camera)
  }

  rafId = requestAnimationFrame(animate)

  /* ------------------------------------------------------- lifecycle */

  const resize = () => {
    const width = container.clientWidth || 1
    const height = container.clientHeight || 1
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(container)

  return {
    setMood(next) {
      mood = next
    },
    setIntensity(next) {
      intensity = Math.min(1, Math.max(0, next))
    },
    pulse() {
      glitch = 1
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(rafId)
      observer.disconnect()

      rainGeometry.dispose()
      rainMaterial.dispose()
      outerGeometry.dispose()
      outerMaterial.dispose()
      innerGeometry.dispose()
      innerMaterial.dispose()
      heartGeometry.dispose()
      heartMaterial.dispose()
      gridGeometry.dispose()
      gridMaterial.dispose()
      renderer.dispose()

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    },
  }
}

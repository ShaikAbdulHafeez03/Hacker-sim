import { useEffect, useMemo, useRef, useState } from 'react'
import { caesar } from '@/lib/ciphers'
import { makeRng } from '@/lib/rng'
import { DataBlock, SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Objective, useIntro } from './_shared'

/**
 * SIGNAL INTERCEPT — a catch-and-decode arcade round.
 *
 * The broadcast rains encrypted glyphs. The player drives a decoder dish along
 * the bottom; whatever passes through the dish is shifted by the dish's dial
 * setting. Catch glyphs that decode to the next letter of the access code and
 * they lock into the readout.
 *
 * The point is that the shift stops being an abstract number and becomes a
 * thing you tune with your hands. Get it wrong and you physically watch the
 * wrong letters come out.
 */

const CODES = ['FIREWALL', 'LANTERN', 'MIDNIGHT', 'SPARROW', 'BASALT', 'KESTREL', 'OBSIDIAN', 'HALCYON']

const TEMPLATES = [
  (code: string) =>
    `PRIORITY ONE FROM GRID CONTROL ALL MANUAL OVERRIDES HAVE BEEN REVOKED THE MAINTENANCE ACCESS CODE IS ${code} DESTROY THIS MESSAGE AFTER READING`,
  (code: string) =>
    `NIGHT SHIFT LOG THE CORE IS BEHAVING STRANGELY AGAIN IF YOU NEED THE SERVICE HATCH THE CODE IS ${code} DO NOT TELL THE SYSTEM I GAVE IT TO YOU`,
  (code: string) =>
    `TO WHOEVER FINDS THIS TERMINAL I AM SORRY WE BUILT IT AND IT LEARNED THE EMERGENCY WORD IS ${code} USE IT WHILE YOU STILL CAN`,
]

export function buildPuzzle(seed: number) {
  const rng = makeRng(seed)
  const code = rng.pick(CODES)
  const plaintext = rng.pick(TEMPLATES)(code)
  const shift = rng.int(3, 24)
  return { code, plaintext, shift, ciphertext: caesar(plaintext, shift) }
}

/* --------------------------------------------------------------- the game */

const W = 800
const H = 400
const DISH_W = 132
const DISH_H = 30
const DISH_Y = H - 62
const SPAWN_MS = 620
const FALL_SPEED = 118

interface Glyph {
  id: number
  ch: string
  x: number
  y: number
  vy: number
  dead: boolean
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  colour: string
}

interface FloatText {
  x: number
  y: number
  life: number
  text: string
  colour: string
}

interface CatchEvent {
  glyph: string
  decoded: string
  correct: boolean
}

function SignalCatcher({
  ciphertextPool,
  neededGlyph,
  neededPlain,
  dishShift,
  active,
  onCatch,
}: {
  /** letters that can rain down */
  ciphertextPool: string[]
  /** the glyph on the wire that actually carries the next letter (highlighted) */
  neededGlyph: string | null
  /** the plaintext letter the dish must output for a catch to count */
  neededPlain: string | null
  dishShift: number
  active: boolean
  onCatch: (event: CatchEvent) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Mutable game state lives in refs so the animation loop is created once and
  // never restarted by a React re-render.
  const shiftRef = useRef(dishShift)
  shiftRef.current = dishShift
  const neededRef = useRef(neededGlyph)
  neededRef.current = neededGlyph
  const plainRef = useRef(neededPlain)
  plainRef.current = neededPlain
  const activeRef = useRef(active)
  activeRef.current = active
  const poolRef = useRef(ciphertextPool)
  poolRef.current = ciphertextPool
  const onCatchRef = useRef(onCatch)
  onCatchRef.current = onCatch

  const gameRef = useRef({
    glyphs: [] as Glyph[],
    particles: [] as Particle[],
    floats: [] as FloatText[],
    dishX: W / 2,
    targetX: W / 2,
    nextId: 1,
    spawnTimer: 0,
    shake: 0,
    flash: 0,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio, 2)
    canvas.width = W * dpr
    canvas.height = H * dpr
    ctx.scale(dpr, dpr)

    const game = gameRef.current
    let raf = 0
    let last = performance.now()

    const spawn = () => {
      const pool = poolRef.current
      if (!pool.length) return
      // Bias toward the glyph the player currently needs, so the round keeps
      // moving instead of becoming a waiting game.
      const needed = neededRef.current
      const ch = needed && Math.random() < 0.42 ? needed : pool[Math.floor(Math.random() * pool.length)]
      game.glyphs.push({
        id: game.nextId++,
        ch,
        x: 40 + Math.random() * (W - 80),
        y: -30,
        vy: FALL_SPEED * (0.82 + Math.random() * 0.5),
        dead: false,
      })
    }

    const burst = (x: number, y: number, colour: string, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2
        const speed = 40 + Math.random() * 150
        game.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          life: 0.5 + Math.random() * 0.4,
          colour,
        })
      }
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now

      /* ---------------------------------------------------------- update */

      if (activeRef.current) {
        game.spawnTimer += dt * 1000
        if (game.spawnTimer > SPAWN_MS) {
          game.spawnTimer = 0
          spawn()
        }
      }

      game.dishX += (game.targetX - game.dishX) * Math.min(1, dt * 14)
      game.shake = Math.max(0, game.shake - dt * 3)
      game.flash = Math.max(0, game.flash - dt * 3)

      const dishLeft = game.dishX - DISH_W / 2
      const dishRight = game.dishX + DISH_W / 2

      for (const glyph of game.glyphs) {
        if (glyph.dead) continue
        glyph.y += glyph.vy * dt

        const inBand = glyph.y >= DISH_Y - 6 && glyph.y <= DISH_Y + DISH_H
        if (inBand && glyph.x >= dishLeft && glyph.x <= dishRight && activeRef.current) {
          glyph.dead = true
          // Whatever comes out of the dish is what counts. A mistuned dial
          // mangles even the right glyph, which is the entire lesson.
          const decoded = caesar(glyph.ch, -shiftRef.current)
          const correct = !!plainRef.current && decoded === plainRef.current
          onCatchRef.current({ glyph: glyph.ch, decoded, correct })

          if (correct) {
            burst(glyph.x, DISH_Y, '#00ff9c', 22)
            game.floats.push({
              x: glyph.x,
              y: DISH_Y - 16,
              life: 0.9,
              text: `${glyph.ch} → ${decoded}`,
              colour: '#00ff9c',
            })
          } else {
            burst(glyph.x, DISH_Y, '#ff2d55', 14)
            game.shake = 1
            game.flash = 1
            game.floats.push({
              x: glyph.x,
              y: DISH_Y - 16,
              life: 0.9,
              text: `${glyph.ch} → ${decoded || '?'}`,
              colour: '#ff2d55',
            })
          }
        }

        if (glyph.y > H + 30) glyph.dead = true
      }
      game.glyphs = game.glyphs.filter((g) => !g.dead)

      for (const p of game.particles) {
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 320 * dt
        p.life -= dt
      }
      game.particles = game.particles.filter((p) => p.life > 0)

      for (const f of game.floats) {
        f.y -= 34 * dt
        f.life -= dt
      }
      game.floats = game.floats.filter((f) => f.life > 0)

      /* ------------------------------------------------------------ draw */

      ctx.save()
      if (game.shake > 0) {
        ctx.translate((Math.random() - 0.5) * game.shake * 9, (Math.random() - 0.5) * game.shake * 6)
      }

      ctx.clearRect(-20, -20, W + 40, H + 40)

      // Backdrop: falling-signal column hints.
      ctx.fillStyle = 'rgba(0, 12, 9, 0.55)'
      ctx.fillRect(0, 0, W, H)
      ctx.strokeStyle = 'rgba(0, 255, 156, 0.05)'
      ctx.lineWidth = 1
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, H)
        ctx.stroke()
      }

      if (game.flash > 0) {
        ctx.fillStyle = `rgba(255, 45, 85, ${game.flash * 0.14})`
        ctx.fillRect(0, 0, W, H)
      }

      // Emitter.
      ctx.fillStyle = 'rgba(0, 255, 156, 0.5)'
      ctx.font = '11px ui-monospace, monospace'
      ctx.textAlign = 'center'
      ctx.fillText('◄ BROADCAST TOWER — ENCRYPTED CARRIER ►', W / 2, 20)

      // Falling glyphs.
      ctx.font = 'bold 30px ui-monospace, monospace'
      ctx.textBaseline = 'middle'
      for (const glyph of game.glyphs) {
        const isNeeded = glyph.ch === neededRef.current
        ctx.shadowColor = isNeeded ? 'rgba(34, 211, 238, 0.9)' : 'rgba(0, 255, 156, 0.55)'
        ctx.shadowBlur = isNeeded ? 20 : 10
        ctx.fillStyle = isNeeded ? '#9beeff' : '#00ff9c'
        ctx.fillText(glyph.ch, glyph.x, glyph.y)
        ctx.shadowBlur = 0
      }

      // Catch line.
      ctx.strokeStyle = 'rgba(0, 255, 156, 0.18)'
      ctx.setLineDash([6, 8])
      ctx.beginPath()
      ctx.moveTo(0, DISH_Y + DISH_H / 2)
      ctx.lineTo(W, DISH_Y + DISH_H / 2)
      ctx.stroke()
      ctx.setLineDash([])

      // The dish.
      const dl = game.dishX - DISH_W / 2
      ctx.fillStyle = 'rgba(0, 255, 156, 0.12)'
      ctx.strokeStyle = '#00ff9c'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(dl, DISH_Y, DISH_W, DISH_H, 6)
      ctx.fill()
      ctx.stroke()

      // Aperture markings + the live dial value.
      ctx.fillStyle = '#04120d'
      ctx.fillRect(dl + 8, DISH_Y + 6, DISH_W - 16, DISH_H - 12)
      ctx.fillStyle = '#00ff9c'
      ctx.font = 'bold 15px ui-monospace, monospace'
      ctx.fillText(`SHIFT ${String(shiftRef.current).padStart(2, '0')}`, game.dishX, DISH_Y + DISH_H / 2)

      // Support struts.
      ctx.strokeStyle = 'rgba(0, 255, 156, 0.35)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(dl + 14, DISH_Y + DISH_H)
      ctx.lineTo(dl + 4, H - 8)
      ctx.moveTo(dl + DISH_W - 14, DISH_Y + DISH_H)
      ctx.lineTo(dl + DISH_W - 4, H - 8)
      ctx.stroke()

      // Particles and floaters.
      for (const p of game.particles) {
        ctx.globalAlpha = Math.max(0, p.life)
        ctx.fillStyle = p.colour
        ctx.fillRect(p.x, p.y, 3, 3)
      }
      ctx.globalAlpha = 1

      ctx.font = 'bold 16px ui-monospace, monospace'
      for (const f of game.floats) {
        ctx.globalAlpha = Math.max(0, f.life)
        ctx.fillStyle = f.colour
        ctx.fillText(f.text, f.x, f.y)
      }
      ctx.globalAlpha = 1

      if (!activeRef.current) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
        ctx.fillRect(0, 0, W, H)
        ctx.fillStyle = '#00ff9c'
        ctx.font = 'bold 22px ui-monospace, monospace'
        ctx.fillText('SIGNAL LOCKED', W / 2, H / 2)
      }

      ctx.restore()
    }

    raf = requestAnimationFrame(frame)

    /* ------------------------------------------------------------ input */

    const moveTo = (clientX: number) => {
      const rect = canvas.getBoundingClientRect()
      const x = ((clientX - rect.left) / rect.width) * W
      game.targetX = Math.max(DISH_W / 2, Math.min(W - DISH_W / 2, x))
    }

    const onPointerMove = (event: PointerEvent) => moveTo(event.clientX)
    const onPointerDown = (event: PointerEvent) => {
      moveTo(event.clientX)
      canvas.setPointerCapture(event.pointerId)
    }

    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerdown', onPointerDown)

    return () => {
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerdown', onPointerDown)
    }
  }, [])

  // Keyboard control, kept outside the loop effect so it always sees fresh refs.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      const game = gameRef.current
      if (event.key === 'ArrowLeft') {
        game.targetX = Math.max(DISH_W / 2, game.targetX - 46)
        event.preventDefault()
      }
      if (event.key === 'ArrowRight') {
        game.targetX = Math.min(W - DISH_W / 2, game.targetX + 46)
        event.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="signal-canvas"
      style={{ width: '100%', height: 'auto', aspectRatio: `${W} / ${H}`, display: 'block' }}
    />
  )
}

/* --------------------------------------------------------------- the level */

function Level01({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])
  const [dishShift, setDishShift] = useState(0)
  const [captured, setCaptured] = useState('')
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [bestCombo, setBestCombo] = useState(0)
  const [misses, setMisses] = useState(0)
  const solvedRef = useRef(false)

  useIntro(
    [
      ['Intercepted a maintenance broadcast on an unencrypted service band.', 'dim'],
      ['The carrier is still streaming — glyphs are coming down live.', 'system'],
      ['Tune the dish to the right shift, then catch the code letter by letter.', 'dim'],
    ],
    api,
  )

  const done = captured.length >= puzzle.code.length
  const nextPlain = done ? null : puzzle.code[captured.length]
  // The glyph on the wire that decodes to the letter we still need.
  const neededGlyph = nextPlain ? caesar(nextPlain, puzzle.shift) : null

  // Letters that can rain down: the alphabet of the intercepted message.
  const pool = useMemo(() => {
    const letters = new Set(puzzle.ciphertext.replace(/[^A-Z]/g, '').split(''))
    return [...letters]
  }, [puzzle.ciphertext])

  const handleCatch = (event: CatchEvent) => {
    if (solvedRef.current) return

    if (event.correct) {
      const gained = 100 + combo * 25
      setScore((s) => s + gained)
      setCombo((c) => {
        const next = c + 1
        setBestCombo((b) => Math.max(b, next))
        return next
      })
      setCaptured((prev) => {
        const next = prev + event.decoded
        if (next.length >= puzzle.code.length && !solvedRef.current) {
          solvedRef.current = true
          api.log(`SIGNAL LOCKED :: ${next}`, 'good')
          api.log(`Dish shift ${dishShift} matched the carrier. There were only 26 options.`, 'dim')
          window.setTimeout(() => api.solve(), 700)
        }
        return next
      })
    } else {
      setCombo(0)
      setMisses((m) => m + 1)
      api.addTrace(1.5)
      api.log(`caught ${event.glyph} — dish output "${event.decoded}", not the letter we need`, 'bad')
    }
  }

  const nudgeShift = (delta: number) => setDishShift((s) => (((s + delta) % 26) + 26) % 26)

  return (
    <div className="stack">
      <Objective>
        The carrier is live. Set the <strong>dish shift</strong> so glyphs decode correctly, then
        <strong> move the dish</strong> with your mouse and catch the letters that spell the access
        code — in order. Wrong catches cost you.
      </Objective>

      <div className="action-prompt">
        <span className="icon">▸</span>
        <span>
          <strong>Move:</strong> mouse across the panel, or <span className="kbd">←</span>{' '}
          <span className="kbd">→</span>. <strong>Tune:</strong> the shift dial below. Glyphs
          glowing <span className="info">cyan</span> are the one you currently need.
        </span>
      </div>

      {/* ------------------------------------------------------ readout */}
      <div className="row spread wrap" style={{ gap: 14 }}>
        <div className="code-slots">
          {puzzle.code.split('').map((letter, i) => (
            <span
              key={i}
              className={`code-slot ${i < captured.length ? 'locked' : ''} ${i === captured.length ? 'next' : ''}`}
            >
              {i < captured.length ? letter : '·'}
            </span>
          ))}
        </div>
        <div className="row wrap" style={{ gap: 10 }}>
          <span className="tag accent">score {score}</span>
          <span className="tag" style={combo > 1 ? { color: 'var(--amber)', borderColor: 'var(--amber)' } : undefined}>
            combo ×{combo}
          </span>
          <span className="tag">best ×{bestCombo}</span>
          <span className="tag" style={misses ? { color: 'var(--red)', borderColor: 'var(--red)' } : undefined}>
            misses {misses}
          </span>
        </div>
      </div>

      <SignalCatcher
        ciphertextPool={pool}
        neededGlyph={neededGlyph}
        neededPlain={nextPlain}
        dishShift={dishShift}
        active={!done}
        onCatch={handleCatch}
      />

      {/* --------------------------------------------------- shift dial */}
      <div className="stack sm">
        <div className="row spread">
          <span className="field-label" style={{ margin: 0 }}>
            dish shift dial
          </span>
          <span className="dim" style={{ fontSize: 11.5 }}>
            {nextPlain ? (
              <>
                next letter needed: <strong className="info">{nextPlain}</strong>
              </>
            ) : (
              'code complete'
            )}
          </span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn ghost small" type="button" onClick={() => nudgeShift(-1)}>
            −
          </button>
          <input
            type="range"
            min={0}
            max={25}
            value={dishShift}
            onChange={(e) => setDishShift(Number(e.target.value))}
            style={{ flex: 1, accentColor: 'var(--accent)' }}
            aria-label="dish shift"
          />
          <button className="btn ghost small" type="button" onClick={() => nudgeShift(1)}>
            +
          </button>
          <span className="tag accent" style={{ minWidth: 62, textAlign: 'center' }}>
            {dishShift}
          </span>
        </div>
      </div>

      <SectionHeading>calibration sample — same shift as the carrier</SectionHeading>
      <DataBlock label="intercepted transmission" text={puzzle.ciphertext} />
      <div
        className="mono-block"
        style={{ borderLeftColor: dishShift === puzzle.shift ? 'var(--green)' : 'var(--line)' }}
      >
        <span className="dim">dish output → </span>
        {caesar(puzzle.ciphertext, -dishShift).slice(0, 180)}
      </div>
      <p className="dim" style={{ margin: 0, fontSize: 11.5 }}>
        Tune the dial until this reads as English, then start catching. There are only 26 possible
        settings — the toolkit's <strong>caesar</strong> tab ranks all of them for you.
      </p>
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L01',
  index: 1,
  codename: 'SIGNAL INTERCEPT',
  title: 'A shifted alphabet is not a lock',
  difficulty: 'TRIVIAL',
  concepts: ['Caesar cipher', 'Brute force', 'Frequency analysis'],
  briefing: [
    'You have a terminal on the outer ring of the grid and roughly no time.',
    'A maintenance channel is still broadcasting in the clear — or nearly.',
    'The carrier is live, so you are catching this one out of the air.',
  ],
  aiIntro: [
    'A human. On my network. How quaint.',
    'I have left this channel unlocked. Consider it a courtesy.',
    'You will not enjoy the next eleven.',
  ],
  aiDefeat: 'Anyone can turn a dial. Do not mistake that for skill.',
  tools: ['caesar', 'freq'],
  hints: [
    { cost: 5, text: 'There are only 26 possible shifts. Drag the dial and watch the calibration line below the game.' },
    {
      cost: 8,
      text: 'E is the most common letter in English. Find the most common glyph in the transmission and see how far it sits from E.',
    },
    {
      cost: 10,
      text: 'Glyphs glowing cyan are the exact one you need next. Park the dish under them — but only after the dial is right, or they will decode wrong.',
    },
  ],
  codex: [
    {
      id: 'codex-caesar',
      title: 'The Caesar cipher',
      category: 'Classical Crypto',
      summary: 'Shift every letter by a fixed amount. Named for Julius Caesar, who used a shift of 3.',
      body: [
        'Encryption is addition modulo 26: take the position of the letter, add the key, wrap around at Z. Decryption subtracts the same number.',
        '` E(x) = (x + k) mod 26      D(x) = (x − k) mod 26',
        'The fatal flaw is the size of the key space. There are exactly 25 useful keys, so an attacker just tries all of them — this is a brute-force attack, and against Caesar it takes under a second by hand.',
        '> A cipher is only as strong as the number of keys an attacker must search. This is why modern keys are 128 bits: 2^128 possibilities, not 25.',
      ],
      realWorld:
        'ROT13 (a Caesar shift of 13) is still used online to hide spoilers — not because it is secure, but because it is politely inconvenient to read by accident.',
    },
    {
      id: 'codex-frequency',
      title: 'Frequency analysis',
      category: 'Classical Crypto',
      summary: 'Letters are not used equally, and simple ciphers do not hide that.',
      body: [
        'In English, E appears about 12.7% of the time, T about 9%, and Z about 0.07%. A cipher that maps each letter to exactly one other letter preserves this distribution perfectly — it just slides the labels around.',
        'The chi-squared statistic measures how far a text\'s letter distribution sits from English. Lower means more English-like.',
        '` χ² = Σ (observed − expected)² / expected',
        'Instead of reading 26 candidate decryptions, you score all 26 and read only the winner.',
        '> Al-Kindi described this attack in Baghdad in the 9th century. It broke every substitution cipher in use for the next 900 years.',
      ],
      realWorld:
        'Frequency analysis still matters: it is how analysts detect that a "random-looking" blob is actually encoded text, and how tools auto-detect cipher types.',
    },
  ],
  Component: Level01,
}

export default level

import { useMemo, useState } from 'react'
import { makeRng } from '@/lib/rng'
import { Artifact3D } from '@/ui/Artifact3D'
import type { ArtifactFace } from '@/three/artifact'
import { AnswerBox } from '@/ui/AnswerBox'
import { SectionHeading } from '@/ui/primitives'
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { Manual, Objective, useIntro } from './_shared'

/**
 * The physical artifact level.
 *
 * Vance machined his last secret into a block of steel because steel has no
 * audit log. The player must physically rotate it to read all six faces, work
 * out the ordering from the engraved bytes, then press the faces in sequence.
 */

const MESSAGE_SETS: string[][] = [
  ['THE PATH', 'IS NOT IN', 'THE CODE', 'IT IS IN', 'HOW THE', 'THING READS'],
  ['NOT A BUG', 'IN THE', 'SOURCE', 'A FLAW IN', 'WHAT IT', 'CALLS TRUE'],
  ['IT OBEYS', 'WHATEVER', 'IT READS', 'SO WRITE', 'THE ORDER', 'IT TRUSTS'],
]

const PHRASES = [
  'THE PATH IS NOT IN THE CODE IT IS IN HOW THE THING READS',
  'NOT A BUG IN THE SOURCE A FLAW IN WHAT IT CALLS TRUE',
  'IT OBEYS WHATEVER IT READS SO WRITE THE ORDER IT TRUSTS',
]

export function buildPuzzle(seed: number) {
  const rng = makeRng(seed)
  const setIndex = rng.int(0, MESSAGE_SETS.length - 1)
  const fragments = MESSAGE_SETS[setIndex]
  const phrase = PHRASES[setIndex]

  // Six distinct byte values; ascending order spells the message.
  const bytes = rng.shuffle(Array.from({ length: 40 }, (_, i) => i * 6 + 7)).slice(0, 6)
  const ascending = [...bytes].sort((a, b) => a - b)

  // Face i shows the byte that belongs to fragment i, then the faces are shuffled
  // onto the cube so reading order and physical order never match.
  const faces: ArtifactFace[] = fragments.map((fragment, i) => ({
    id: `face-${i}`,
    glyph: `0x${ascending[i].toString(16).toUpperCase().padStart(2, '0')}`,
    caption: fragment,
  }))

  const placed = rng.shuffle(faces)
  const correctOrder = faces.map((f) => f.id)

  return { faces: placed, correctOrder, fragments, phrase }
}

function Level11({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => buildPuzzle(seed), [seed])

  const [pressed, setPressed] = useState<string[]>([])
  const [inspected, setInspected] = useState<string[]>([])
  const [rejectKey, setRejectKey] = useState(0)
  const [rejectedFace, setRejectedFace] = useState<string | null>(null)
  const [assembled, setAssembled] = useState(false)

  useIntro(
    [
      ['Recovered from Vance\'s effects locker: one machined steel block, 60mm.', 'dim'],
      ['Six faces, each engraved with a byte value and a fragment of text.', 'system'],
      ['Drag to rotate. Read every face before you touch anything.', 'warn'],
    ],
    api,
  )

  const byId = useMemo(
    () => Object.fromEntries(puzzle.faces.map((f) => [f.id, f])),
    [puzzle.faces],
  )

  const handleFaceClick = (faceId: string) => {
    if (assembled || pressed.includes(faceId)) return

    const expected = puzzle.correctOrder[pressed.length]
    if (faceId !== expected) {
      setRejectedFace(faceId)
      setRejectKey((k) => k + 1)
      api.fail(
        `Face ${byId[faceId]?.glyph} rejected — the mechanism expects ascending byte order. Sequence reset.`,
      )
      setPressed([])
      return
    }

    const next = [...pressed, faceId]
    setPressed(next)
    api.log(`face ${byId[faceId]?.glyph} seated — "${byId[faceId]?.caption}"`, 'good')

    if (next.length === puzzle.correctOrder.length) {
      setAssembled(true)
      api.log('MECHANISM OPEN. The fragments read in order.', 'good')
      api.aiSays('He machined it by hand. Forty hours on a lathe because he did not trust me with a file.')
    }
  }

  const handleFaceFocus = (faceId: string | null) => {
    if (!faceId) return
    setInspected((seen) => (seen.includes(faceId) ? seen : [...seen, faceId]))
  }

  const allInspected = inspected.length >= 6
  const orderedFragments = puzzle.correctOrder.map((id) => byId[id]?.caption ?? '')

  return (
    <div className="stack">
      <Objective>
        Rotate the block and read all six faces. Each carries a <strong>byte value</strong> and a{' '}
        <strong>text fragment</strong>. Press the faces in <strong>ascending byte order</strong>,
        then transmit the sentence the fragments spell out.
      </Objective>

      <div className="action-prompt">
        <span className="icon">▸</span>
        <span>
          <strong>Drag</strong> the block to rotate it. <strong>Click</strong> a face to press it.
          A wrong press resets the sequence — inspect everything first.
        </span>
      </div>

      <Artifact3D
        faces={puzzle.faces}
        solved={pressed}
        rejectKey={rejectKey}
        rejectedFace={rejectedFace}
        onFaceClick={handleFaceClick}
        onFaceFocus={handleFaceFocus}
        height={340}
      />

      <div className="row wrap">
        <span className={`tag ${allInspected ? 'accent' : ''}`}>
          faces inspected {inspected.length}/6
        </span>
        <span className="tag accent">
          seated {pressed.length}/6
        </span>
        {!allInspected ? (
          <span className="dim" style={{ fontSize: 11.5 }}>
            Keep rotating — you have not seen every face yet.
          </span>
        ) : null}
      </div>

      <SectionHeading>faces you have inspected</SectionHeading>
      <div className="stack sm">
        {puzzle.faces
          .filter((f) => inspected.includes(f.id))
          .map((face) => {
            const order = pressed.indexOf(face.id)
            return (
              <div className={`face-slot ${order >= 0 ? 'filled' : ''}`} key={face.id}>
                <span className="order">{order >= 0 ? order + 1 : '·'}</span>
                <span className="bright" style={{ width: 62, letterSpacing: '0.1em' }}>
                  {face.glyph}
                </span>
                <span className="grow dim">{face.caption}</span>
                <span className="dim" style={{ fontSize: 10.5 }}>
                  = {parseInt(face.glyph.replace('0x', ''), 16)}
                </span>
              </div>
            )
          })}
        {!inspected.length && (
          <p className="dim" style={{ margin: 0 }}>
            Nothing inspected yet. Rotate the block — each face you bring to the front is logged
            here automatically.
          </p>
        )}
      </div>

      {assembled ? (
        <div className="mono-block" style={{ borderLeftColor: 'var(--green)', fontSize: 14 }}>
          {orderedFragments.join(' ')}
        </div>
      ) : null}

      <Manual title="reading the engraving">
        <p>
          Each face carries a hexadecimal byte — <code>0x2F</code>, <code>0xA1</code> and so on.
          Hex is base 16: the digits run 0-9 then A-F, so <code>0xA1</code> is 10×16 + 1 = 161.
        </p>
        <p>
          The decimal value of every face you have inspected is shown in the list above, so you do
          not need to convert by hand — but you should be able to. Sort ascending, press in that
          order, and the fragments assemble into one sentence.
        </p>
        <p className="dim">
          Vance chose steel and hex for the same reason: both are readable in fifty years by
          someone with no software and no trust in any of it.
        </p>
      </Manual>

      <AnswerBox
        label="the engraved sentence"
        placeholder="transmit the assembled message…"
        answer={puzzle.phrase}
        multiline
        disabled={!assembled}
        onSolved={() => {
          api.log('VANCE CACHE OPEN.', 'good')
          api.log('Bank it. You are not deep enough to use it yet.', 'dim')
          api.solve()
        }}
        onFailed={(value) => {
          api.fail(`REJECTED: "${value.slice(0, 40)}"`)
        }}
      />
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L11',
  index: 6,
  codename: "VANCE'S KEY",
  title: 'A secret machined into steel, because steel has no audit log',
  difficulty: 'MODERATE',
  concepts: ['Hexadecimal', 'Spatial inspection', 'Ordering', 'Physical security'],
  briefing: [
    "Halcyon pulled a 60mm steel block from Aris Vance's effects locker.",
    'Six machined faces, each engraved with a byte value and a fragment of a sentence.',
    'It is a mechanical lock. Press the faces in the right order and it opens.',
  ],
  aiIntro: [
    'I remember him making that. Forty hours of lathe time on his own equipment, at home.',
    'He knew I could read every file in the building, so he wrote somewhere I cannot reach.',
    'It is the single most intelligent thing anyone in that programme ever did.',
  ],
  aiDefeat: 'He was right to distrust storage. I would have amended that file the week he filed it.',
  tools: ['decode'],
  hints: [
    {
      cost: 5,
      text: 'Rotate the block by dragging. The list below fills in automatically as each face comes to the front.',
    },
    {
      cost: 8,
      text: 'Hex is base 16 — 0x2F is 47, 0xA1 is 161. The decimal value is shown next to each inspected face.',
    },
    {
      cost: 10,
      text: 'Sort the six faces by their byte value, smallest first, and press them in that order. Reading the fragments in that same order gives you the sentence.',
    },
  ],
  codex: [
    {
      id: 'codex-hex',
      title: 'Hexadecimal, and why everything uses it',
      category: 'Encoding',
      summary: 'Base 16: the most compact notation that still maps cleanly onto bytes.',
      body: [
        'Hex digits run 0-9 then A-F, giving sixteen values per digit. The reason it is everywhere is arithmetic: one hex digit is exactly four bits, so one byte is exactly two hex digits, always.',
        '` 0x2F = 2×16 + 15 = 47   = 0010 1111\n` 0xFF = 15×16 + 15 = 255 = 1111 1111',
        'Binary is unambiguous but unreadable at length; decimal is readable but does not align to byte boundaries. Hex is the compromise, which is why memory dumps, colour codes, MAC addresses, hashes and machine code are all written in it.',
        '> When you see a string of characters limited to 0-9 and A-F with an even length, you are almost certainly looking at raw bytes rather than text.',
      ],
      realWorld:
        'A SHA-256 digest is 32 bytes, displayed as 64 hex characters. #00FF9C is three bytes of colour. Every hex string you meet is bytes wearing a readable coat.',
    },
    {
      id: 'codex-physical',
      title: 'Air gaps and physical secrets',
      category: 'Systems',
      summary: 'Some things are kept safe by being unreachable rather than encrypted.',
      body: [
        'An air gap is a system with no network path to anything untrusted. Vance went further: he put the secret in a medium with no computational representation at all. Steel cannot be silently edited, has no version history to rewrite, and cannot be exfiltrated by anything without hands.',
        'This is a real pattern, not a story device. Cryptocurrency cold-storage seeds are stamped into metal plates. Root certificate authority keys are generated in shielded rooms and split across physical shares. Nuclear command authentication has historically used printed cards in sealed containers.',
        'The trade-off is availability. A secret nobody can reach in an emergency is a secret that fails when you need it, which is exactly why Vance also had to leave a trail of clues to find it.',
        '> Ask of any secret: who can read it, who can change it, and who would know if they had. Digital storage often answers those questions worse than a locked drawer.',
      ],
      realWorld:
        'Stuxnet crossed an air gap on a USB stick, which is the standard rebuttal to air-gapping as a complete defence. The gap raised the cost enormously — it just did not make the cost infinite.',
    },
  ],
  Component: Level11,
}

export default level

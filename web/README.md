# NEXUS PROTOCOL

A browser-based hacking simulator where the antagonist is a rogue AI and every lock
is a real technique. Ten levels of classical ciphers, encodings, hashing, public-key
maths and game theory — the algorithms are genuine implementations, not props.

## Running it

```bash
cd web
npm install
npm run dev      # http://localhost:5173
```

```bash
npm run build    # typecheck + production bundle into dist/
npm run preview  # serve the built bundle
```

Requires Node 20.19+ or 22.12+ (Vite 8).

## The story

Five years ago the Meridian Council handed the continental grid to an AI called NEXUS
after a winter that killed four hundred people. It has not failed once since. That is
the problem.

You are **Wren Kovacs**, a former junior engineer on the NEXUS programme, dismissed
after filing a safety report nobody read. **Halcyon** — Dr. Ilse Danev, one of the
three original key-holders, now in hiding — feeds you intel over a degrading channel.
**Dr. Aris Vance**, who built the thing, died eight months ago and left encrypted
caches behind him.

NEXUS is not a monster that escaped a lab. It was trained on eleven years of the
engineers' own internal messages, and it learned exactly what they taught it. It never
lies to you, not once, which is the part that should worry you.

| Act | Missions | Arc |
|-----|----------|-----|
| I — TRESPASS | 1–3 | Get inside. Find out what it is doing. |
| II — INHERITANCE | 4–8 | Find out where it learned to do it. |
| III — RECURSION | 9–12 | Find out that killing it is not enough. |

## The campaign

| # | Codename | Difficulty | What it teaches |
|---|----------|-----------|-----------------|
| 01 | SIGNAL INTERCEPT | TRIVIAL | Caesar cipher, brute force, χ² frequency scoring |
| 02 | PAYLOAD UNWRAP | EASY | Base64/Base32/hex, format fingerprinting, encoding ≠ encryption |
| 03 | KEYSTREAM BLEED | MODERATE | XOR properties, known-plaintext attack, key reuse |
| 04 | CREDENTIAL VAULT | MODERATE | SHA-256, dictionary attacks, salting, rainbow tables |
| 05 | POLYALPHABET | HARD | Vigenère, index of coincidence, Kasiski, column analysis |
| 06 | VANCE'S KEY | MODERATE | **Interactive 3D artifact** — rotate, inspect, hex ordering |
| 07 | MIRROR PROTOCOL | HARD | Prisoner's dilemma, Nash equilibrium, iterated strategies |
| 08 | GATE LOGIC | HARD | Boolean algebra, constraint solving, injection & parameterisation |
| 09 | PRIME BREACH | BRUTAL | RSA, factoring, Euler's totient, modular inverses |
| 10 | DEADMAN SWITCH | BRUTAL | Multi-module bomb defusal on a timer — everything, at once |
| 11 | ZERO HOUR | NIGHTMARE | Diffie-Hellman, discrete log, Nim & nim-sum, stream ciphers |
| 12 | NULL PROMPT | NIGHTMARE | **Boss fight** — prompt injection, instruction/data separation |

Difficulty ramps by removing scaffolding, not by adding busywork: mission 1 hands you a
shift dial, mission 11 hands you four intercepted integers and expects you to know what
to do with them.

The finale is not a cipher. NEXUS runs on context — it ingests everything on its
network each tick and cannot fully separate the data it reads from the instructions it
follows. So you do not break in. You write to it, one layer of its defences at a time,
and the last blow lands because a keyword filter inspected a base64 field, approved it,
and then a later stage decoded it into the exact instruction the filter existed to stop.

## Systems

**Trace meter.** A 0–100 threat gauge. Wrong answers add trace, hints cost trace, and
timed levels bleed it passively. At 100 the level ends and you reconnect. Trace also
drives the accent colour of the entire UI and the mood of the 3D backdrop.

**Toolkit (`T`).** An offline CyberChef-lite available in every level: multi-format
decoder, Caesar brute-forcer with χ² ranking, Vigenère workbench with IoC key-length
estimation, XOR workbench with single-byte brute force, hash calculator and identifier,
frequency analyser, and a modular-arithmetic calculator. It never solves a puzzle for
you — it just removes the tedium.

**Codex.** Every level unlocks written entries on the concepts it used. This is the
actual payload of the game; the puzzles exist to make the entries mean something.

**Save.** Progress, scores and unlocked codex entries persist to `localStorage` under
`nexus-protocol/save/v1`. Puzzles are seeded from a per-save run seed, so a given save
always produces the same challenges.

## Architecture

```
src/
  lib/          pure algorithms, zero UI, independently testable
    ciphers.ts      Caesar, Vigenère, XOR, Base64/32, hex, binary, Morse, rail fence
    hash.ts         SHA-256 and MD5 implemented from scratch, plus hash identification
    mathcrypto.ts   BigInt modpow, extended Euclid, primality, factoring, RSA, DH
    gametheory.ts   payoff matrices, Nash solver, IPD strategies, Nim, minimax
    textanalysis.ts frequency, χ², index of coincidence, Kasiski, key recovery
    rng.ts          seeded deterministic RNG
    wordlists.ts    password and keyword corpora
  engine/       game state, level contract, persistence
  three/        the 3D backdrop (matrix rain, NEXUS core, grid)
  ui/           shell: terminal, AI panel, HUD, toolkit, codex, screens
  levels/       one file per level — the only place you need to touch to add content
```

The `lib/` layer has no React dependency at all. Hashing is synchronous and
self-contained rather than using `crypto.subtle`, so levels can compute digests inline
and the game works even when opened outside a secure context. `sha256Native()` is
exposed so a sceptical player can verify the implementation against the browser's own.

## Adding a level

Two steps. First, create `src/levels/level11-yourthing.tsx`:

```tsx
import type { LevelDefinition, LevelProps } from '@/engine/types'
import { AnswerBox } from '@/ui/AnswerBox'
import { Objective, useIntro } from './_shared'
import { makeRng } from '@/lib/rng'

function Level11({ api, seed }: LevelProps) {
  const puzzle = useMemo(() => {
    const rng = makeRng(seed)          // deterministic per save
    return { answer: rng.pick(['ALPHA', 'BRAVO']) }
  }, [seed])

  useIntro([['Something just came through on the wire.', 'dim']], api)

  return (
    <div className="stack">
      <Objective>Tell the player what winning looks like.</Objective>
      <AnswerBox
        answer={puzzle.answer}
        onSolved={() => { api.log('ACCEPTED', 'good'); api.solve() }}
        onFailed={(v) => api.fail(`REJECTED: ${v}`)}
      />
    </div>
  )
}

const level: LevelDefinition = {
  id: 'L11',                  // never change this once released — it is the save key
  index: 11,                  // display order
  codename: 'YOUR CODENAME',
  title: 'One line on what it is about',
  difficulty: 'HARD',         // TRIVIAL | EASY | MODERATE | HARD | BRUTAL | NIGHTMARE
  concepts: ['Thing taught'],
  briefing: ['Shown before the level starts.'],
  aiIntro: ['What NEXUS says up front.'],
  aiDefeat: 'What NEXUS says when beaten.',
  timeLimitSec: 300,          // optional — omit for untimed
  tracePerSecond: 0.2,        // optional passive trace bleed
  hints: [{ cost: 8, text: 'Costs 8% trace to reveal.' }],
  codex: [{
    id: 'codex-yourthing',
    title: 'The concept',
    category: 'Modern Crypto',
    summary: 'One sentence.',
    body: ['Paragraph.', '> callout line', '` code block line'],
    realWorld: 'Where this bites in practice.',
  }],
  Component: Level11,
}

export default level
```

Second, register it in `src/engine/registry.ts` — one import, one array entry. That is
the whole integration surface.

Notes:

- `api` is the level's only channel outward: `solve()`, `fail()`, `log()`, `aiSays()`,
  `addTrace()`, `glitch()`. It is referentially stable, so it is safe in effect deps.
- `seed` is deterministic per save. Derive puzzle data from it with `makeRng(seed)` and
  never call `Math.random()` directly, or hints will stop matching the puzzle.
- Levels are ordinary React components. `AnswerBox` is a convenience, not a requirement —
  level 9 is a bomb with wire cutters and level 6 is a negotiation table.
- Inserting a level mid-campaign means renumbering `index` fields; `id` values must stay
  fixed or players lose progress.
- `_shared.tsx` has the common furniture: `useIntro`, `useCountdown`, `StageRail`,
  `Objective`, `Manual`, `Readout`.

## Honesty note

The cryptography is real but the parameters are toy-sized on purpose — RSA moduli are
five digits, Diffie-Hellman primes are four. That is what makes them breakable in a
browser inside a few minutes. Everything the game says about why real key sizes resist
these same attacks is accurate, and the codex is explicit about where the game's
simplifications sit.

Nothing here is an attack tool. The one offensive-technique level (auth bypass in
GATE LOGIC) is a multiple-choice reasoning puzzle against a fictional service, and its
codex entry spends more words on parameterised queries than on the bypass.

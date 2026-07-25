# NEXUS PROTOCOL — Product Reference

> Developed by **Strophic** · v1.0.0 · single-player browser game · no backend, no accounts, no telemetry

This is the engineering/product reference for the project. For a player-facing overview see
[README.md](README.md); for level-authoring instructions see [web/README.md](web/README.md).

---

## 1. What the product is

NEXUS PROTOCOL is a story-driven hacking simulator that runs entirely in the browser. The
player infiltrates a rogue grid-control AI (NEXUS) across **12 missions**, each built on a
genuinely implemented technique — classical ciphers, encodings, hashing, public-key maths,
game theory — with parameters shrunk to toy sizes so they are breakable by hand. Clearing a
mission unlocks **codex** entries that teach the real-world version of the concept. The
puzzles are the vehicle; the codex is the payload.

**Elevator pitch:** a CTF disguised as a cyberpunk thriller, honest about its simplifications.

### Design pillars

1. **Real techniques, toy parameters.** SHA-256 and MD5 are implemented from scratch; RSA
   uses 5-digit moduli so factoring works in-browser. The codex states exactly where the
   simplifications sit.
2. **Difficulty by removing scaffolding**, not adding busywork. Mission 1 hands you a shift
   dial; mission 11 hands you four intercepted integers.
3. **Nothing leaves the tab.** No servers, no analytics. Saves live in `localStorage`.
4. **Not an attack tool.** The one offensive-technique level is a multiple-choice reasoning
   puzzle against a fictional service.

---

## 2. Tech stack

| Layer | Choice | Version | Notes |
|-------|--------|---------|-------|
| Language | TypeScript | ~5.9 | strict; `tsc --noEmit` gates the build |
| UI | React | 19 | function components + hooks only |
| State | Zustand | 5 | single store in `engine/store.ts`, no context providers |
| 3D backdrop | three.js | 0.185 | matrix rain, NEXUS core, grid; mood-driven |
| Build | Vite | 8 | `@vitejs/plugin-react`, ES2022 target, `@/` → `src/` alias |
| Styling | Plain CSS | — | three stylesheets, CSS variables for theming; no framework |
| Persistence | `localStorage` | — | key `nexus-protocol/save/v1` |
| Testing | Custom SSR harnesses | — | `tools/verify.ts` (logic), `tools/rendercheck.tsx` (render) |

Requires **Node 20.19+ or 22.12+** (Vite 8). No runtime dependencies beyond react,
react-dom, three, zustand. Crypto is deliberately hand-rolled (not `crypto.subtle`) so it is
synchronous, inspectable, and works outside secure contexts; `sha256Native()` is exposed so
players can verify the implementation against the browser's own.

### Scripts (run from `web/`)

| Command | What it does |
|---------|--------------|
| `npm run dev` | Dev server at http://localhost:5173 |
| `npm run build` | Typecheck + production bundle into `dist/` |
| `npm run preview` | Serve the built bundle |
| `npm run typecheck` | `tsc --noEmit` only |
| `npm run verify` | SSR-builds and runs `tools/verify.ts` — asserts the puzzle/crypto logic |
| `npm run rendercheck` | SSR-renders every screen/level looking for crashes |
| `npm run check` | typecheck + verify + rendercheck — the full gate |

---

## 3. Repository layout

```
hacker_sim/
├── README.md            repo overview, points into web/
├── PRODUCT.md           this document
├── main.py              ┐
├── scripts/             │ original pygame prototype (title screen only)
├── assets/              │ kept for reference — nothing in web/ depends on it
├── levels/              ┘ still runs with `uv run main.py`
└── web/                 THE GAME — everything below lives here
    ├── index.html       single entry point
    ├── package.json
    ├── vite.config.ts   base './', alias @ → src/
    ├── tsconfig.json
    ├── tools/
    │   ├── verify.ts        logic assertions run headless via vite SSR build
    │   └── rendercheck.tsx  renders every screen server-side to catch crashes
    └── src/
        ├── main.tsx         React root
        ├── App.tsx          phase router + backdrop + CRT/glitch overlays
        ├── lib/             PURE ALGORITHMS — zero UI, zero React, independently testable
        │   ├── ciphers.ts       Caesar, Vigenère, XOR, Base64/32, hex, binary, Morse, rail fence
        │   ├── hash.ts          SHA-256 + MD5 from scratch, hash identification
        │   ├── mathcrypto.ts    BigInt modpow, extended Euclid, primality, factoring, RSA, DH
        │   ├── gametheory.ts    payoff matrices, Nash solver, IPD strategies, Nim, minimax
        │   ├── textanalysis.ts  frequency, χ², index of coincidence, Kasiski, key recovery
        │   ├── rng.ts           seeded deterministic RNG
        │   └── wordlists.ts     password + keyword corpora
        ├── engine/          GAME STATE & CONTRACTS
        │   ├── types.ts         LevelDefinition / LevelApi / GamePhase — the level contract
        │   ├── store.ts         zustand store: phases, trace, scoring, terminal, hints
        │   ├── save.ts          localStorage load/persist/migrate
        │   └── registry.ts      the ordered level list — one import + one entry per level
        ├── story/
        │   └── script.ts        narrative beats, acts, speaker profiles
        ├── three/           3D BACKDROP (imperative three.js behind one React wrapper)
        │   ├── scene.ts         scene graph + mood system (boot/idle/alert/critical/victory/defeat)
        │   ├── artifact.ts      the level-6 interactive 3D key
        │   └── Backdrop.tsx     React wrapper component
        ├── ui/              SHELL — screens and shared furniture
        │   ├── screens.tsx      Boot, Home, MainMenu, Briefing, Debrief, Traced, Endgame
        │   ├── GameScreen.tsx   in-mission layout (stage / side panels / terminal)
        │   ├── StoryScreen.tsx  between-mission narrative beats
        │   ├── Terminal.tsx     shared scrolling log feed
        │   ├── Hud.tsx          topbar: brand, breadcrumb, trace meter
        │   ├── Toolkit.tsx      the offline CyberChef-lite drawer (hotkey T)
        │   ├── Codex.tsx        unlocked-lessons browser
        │   ├── AnswerBox.tsx    convenience answer input (not mandatory for levels)
        │   ├── Artifact3D.tsx   3D artifact viewport for level 6
        │   ├── Tutorial.tsx     first-run overlay
        │   └── primitives.tsx   Panel, Stat, Tag
        ├── levels/          ONE FILE PER LEVEL — the only place content lives
        │   ├── _shared.tsx      useIntro, useCountdown, StageRail, Objective, Manual, Readout
        │   └── level01…level12  see campaign table below
        └── styles/
            ├── global.css       tokens, threat-colour system, utilities, buttons
            ├── layout.css       screen structures (topbar, workspace, pages, home, boot…)
            └── interactive.css  puzzle-specific widgets
```

**Dependency direction:** `lib/` ← `engine/` ← (`ui/`, `levels/`, `three/`). `lib/` imports
nothing from the app. Levels talk outward only through `LevelApi`.

---

## 4. Screen / phase flow

The store's `phase` field drives which screen renders (routing lives in `App.tsx`; there is
no URL router):

```
boot ──► home ──► menu ──► (story?) ──► briefing ──► playing ──► debrief ──► (story?) ──┐
          ▲        ▲                                    │                               │
          │        │                                    ▼                               │
          │        └────────────── traced ◄── trace hits 100                            │
          │                                                                             ▼
          └──────────────────────────────────── endgame ◄── after mission 12 ◄── next level
```

- **boot** — fake BIOS sequence, skippable, sets the tone.
- **home** — title screen: start/resume, About panel, codex, "developed by Strophic" credit.
- **menu** — mission select grouped by act, stats, wipe-progress.
- **story** — narrative beats before/after specific missions (`story/script.ts`).
- **briefing / playing / debrief** — the mission loop.
- **traced** — failure state when the trace meter maxes; retry or bail.
- **endgame** — campaign-complete stats.

The **Codex** is an overlay (local state in `App.tsx`), not a phase — it can open from home,
menu, and debrief without losing place.

**Mobile gate:** phones and small touch tablets (`max-width: 767px`, or coarse pointer under
1024px) never reach the phases above — `App.tsx` renders a themed "DESKTOP TERMINAL
REQUIRED" screen instead (`MobileGate` in `ui/screens.tsx`). The check is a live
`matchMedia` subscription, so rotating a tablet or resizing re-evaluates it instantly.

---

## 5. Core systems

### Trace meter
0–100 threat gauge per mission. Wrong answers +6, hints cost their listed %, timed levels
bleed passively (`tracePerSecond` or derived from `timeLimitSec`). At 100 the phase flips to
`traced`. Trace also drives `document.body.dataset.threat` (calm/alert/critical), which
recolours the entire CSS accent system, and the mood of the three.js backdrop.

### Scoring
`score = difficultyBase × max(0.15, 1 − 0.15·hints − trace/200 − 0.05·(attempts−1))`,
where base is 100 (TRIVIAL) → 1200 (NIGHTMARE). Best score and best time per level persist.

### Toolkit (hotkey `T`)
Offline utility drawer available in every mission: multi-format decoder, Caesar brute-forcer
with χ² ranking, Vigenère workbench with IoC key-length estimation, XOR workbench, hash
calculator/identifier, frequency analyser, modular-arithmetic calculator. It removes tedium
but never solves the puzzle.

### Codex
Every level ships `CodexEntry[]`; clearing the level unlocks them permanently. Entries carry
a category, body paragraphs (with `> ` callout and `` ` `` code-line conventions), and a
`realWorld` note.

### Save / determinism
`SaveData` (records, codex, settings, run seed) persists to `localStorage` under
`nexus-protocol/save/v1`. Each level's puzzle derives from
`levelSeed = seedFromString(levelId) XOR runSeed`, so a save always regenerates identical
challenges — hints always match the puzzle. Levels must use `makeRng(seed)`, never
`Math.random()`.

---

## 6. The campaign

| # | ID | File | Codename | Difficulty | Teaches |
|---|----|------|----------|-----------|---------|
| 01 | L01 | level01-caesar | SIGNAL INTERCEPT | TRIVIAL | Caesar cipher, brute force, χ² scoring |
| 02 | L02 | level02-encoding | PAYLOAD UNWRAP | EASY | Base64/32/hex, format fingerprinting |
| 03 | L03 | level03-xor | KEYSTREAM BLEED | MODERATE | XOR, known-plaintext, key reuse |
| 04 | L04 | level04-hash | CREDENTIAL VAULT | MODERATE | SHA-256, dictionary attacks, salting |
| 05 | L05 | level05-vigenere | POLYALPHABET | HARD | Vigenère, IoC, Kasiski |
| 06 | L11 | level11-artifact | VANCE'S KEY | MODERATE | interactive 3D artifact, hex ordering |
| 07 | L06 | level06-dilemma | MIRROR PROTOCOL | HARD | prisoner's dilemma, Nash equilibrium |
| 08 | L07 | level07-logic | GATE LOGIC | HARD | boolean algebra, constraint solving, parameterisation |
| 09 | L08 | level08-rsa | PRIME BREACH | BRUTAL | RSA, factoring, totient, modular inverses |
| 10 | L09 | level09-bomb | DEADMAN SWITCH | BRUTAL | multi-module timed bomb defusal |
| 11 | L10 | level10-nexus | ZERO HOUR | NIGHTMARE | Diffie-Hellman, discrete log, Nim |
| 12 | L12 | level12-injection | NULL PROMPT | NIGHTMARE | boss fight — prompt injection, instruction/data separation |

Acts: **I Trespass** (1–3) · **II Inheritance** (4–8) · **III Recursion** (9–12).
⚠ **`id` ≠ display slot.** VANCE'S KEY (`L11`) was inserted at display index 6, so IDs and
file numbers do not follow campaign order. The registry sorts by each level's `index` field;
the stable `id` is the save key and must never change after release.

---

## 7. Conventions & invariants

- **Adding a level** = one file in `src/levels/` + one entry in `engine/registry.ts`. Full
  walkthrough with template in [web/README.md](web/README.md).
- `LevelApi` is referentially stable — safe in effect dependency arrays.
- Never renumber a released level's `id`; renumbering `index` reorders display only.
- `lib/` stays React-free. If a helper needs a hook, it belongs in `levels/_shared.tsx`.
- Styling uses the existing CSS variable system (`--accent`, `--line`, threat colours);
  no inline hex colours in components.
- All persistent-format changes go through `engine/save.ts` with a version bump/migration.
- `npm run check` must pass before shipping — it typechecks, asserts puzzle logic, and
  SSR-renders every screen.

---

## 8. Deployment (CI/CD)

Hosting is **Vercel**, project `strophic/hacker-sim`, deployed **via the Vercel CLI from
GitHub Actions** — the repo is *not* connected through Vercel's Git integration (connecting
it too would double-deploy).

Pipeline: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)

```
push (any branch) ──► check job ──► deploy job
                      npm run check      vercel pull → vercel build → vercel deploy --prebuilt
                      (typecheck +       main branch  → production
                       14k assertions +  other branch → preview URL (shown in the
                       rendercheck)                     workflow run summary)
```

- A failed check blocks the deploy — broken puzzles never ship.
- The build happens in CI (`--prebuilt`), so what was tested is what gets uploaded.
- Local link lives in `web/.vercel/` (gitignored). Re-link with
  `vercel link --project hacker-sim --scope strophic` from `web/`.
- Required repository secret: `VERCEL_TOKEN` (create at vercel.com → Account Settings →
  Tokens). `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` are plain env vars in the workflow —
  they identify the project but grant nothing without the token.
- Manual escape hatch: `vercel deploy --prod` from `web/` deploys whatever is on disk.

## 9. Credits

| Role | Who |
|------|-----|
| Design & development | **Strophic** |
| Engine / stack | React 19 · TypeScript · Vite 8 · three.js · Zustand |

The in-game home screen carries the credit: *developed by STROPHIC*.

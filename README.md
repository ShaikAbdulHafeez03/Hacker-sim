# Hacker Sim

A browser game where you break into a rogue AI's systems using real cryptography,
hashing and game theory. Ten levels, escalating difficulty, and a codex that turns
each puzzle into something you actually learned.

## Play it

```bash
cd web
npm install
npm run dev
```

The game lives in [`web/`](web/) — see [web/README.md](web/README.md) for the full
level list, architecture, and instructions for adding your own levels.

## Repository layout

| Path | What it is |
|------|-----------|
| `web/` | The browser game — Vite + React + TypeScript + three.js. This is the project. |
| `main.py`, `scripts/`, `assets/`, `levels/` | The original pygame prototype (a title screen). Kept for reference; not used by the browser game. |

The pygame prototype is untouched and still runs with `uv run main.py`. Nothing in
`web/` depends on it.

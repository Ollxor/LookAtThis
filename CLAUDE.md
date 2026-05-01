# LookAtThis — Project Bible

A surreal 2D open-world exploration game built by Olle and Pontus.
Vibes: Samorost, Everything, The Dig.

**Milestone 1 = "walkable chat"**: two players appear as sprites on a shared canvas,
walk around with arrow keys / WASD, and chat via speech bubbles. Everything else
(rooms, NPCs, items, weird mechanics) gets layered on top after this works.

---

## Tech stack

| Tool | Role |
|---|---|
| **Phaser 3** | 2D game engine — handles the canvas, game loop, input, sprites |
| **Supabase** | Auth (magic-link email), realtime presence, message persistence |
| **Vite** | Dev server + production build |
| **Vercel** | Hosting — auto-deploys from the `main` branch |

## How to run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173 in your browser.
You need a filled-in `.env.local` first — see Setup in the README.

## How to sync the in-game chat

```bash
npm run sync-chat
```

Pulls messages from Supabase since the last sync and appends them to `chatlog.md`.
Format:

```
## YYYY-MM-DD HH:MM — DisplayName
message content
```

`chatlog.md` is committed to the repo so Claude can read it.
`.chatlog-cursor` (tracks the sync position) is gitignored.

## Env vars (in `.env.local`, gitignored)

```
VITE_SUPABASE_URL          — Project URL from Supabase dashboard
VITE_SUPABASE_ANON_KEY     — Public anon key (safe for browser)
SUPABASE_SERVICE_ROLE_KEY  — Secret key, only used by sync-chat script
```

## Git flow

- Work in feature branches
- Merge to `main`
- Vercel auto-deploys from `main`

## Principles

- **Vanilla JS only.** No TypeScript, no React, no build-time type checking.
- **Comment generously.** Every file should be readable by a non-developer.
- **Don't overbuild.** No state libraries, no ECS, no abstractions until they're earned.
  Three similar lines is better than a premature abstraction.

## Project structure

```
src/main.js              — Auth gate + Phaser game init
src/auth.js              — Supabase client, magic link, profile helpers
src/chat.js              — Chat input, speech bubbles, message persistence
src/presence.js          — Supabase Realtime presence (other players' positions)
src/scenes/WorldScene.js — The main game world (Phaser scene)
scripts/sync-chat.js     — CLI: pull messages → chatlog.md
migration.sql            — Paste into Supabase SQL editor to create tables
```

## Adding a new scene

1. Copy `src/scenes/WorldScene.js` → `src/scenes/YourScene.js`
2. Change `super({ key: 'YourScene' })` to your scene's name
3. Add it to the `scene` array in `src/main.js`
4. To transition from WorldScene: `this.scene.start('YourScene')`
5. Document what the scene is in README.md

## Database tables

**profiles** — one row per user
- `id` (uuid, FK → auth.users)
- `display_name` (text)
- `created_at`

**messages** — every chat message
- `id`, `user_id`, `display_name`, `content`
- `position_x`, `position_y` — where in the world it was sent
- `created_at`

Row Level Security is enabled on both tables. Users can only insert/update their own rows.

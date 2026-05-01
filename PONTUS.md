# Welcome, Pontus

This is a step-by-step setup so you can get the LookAtThis prototype running locally and start co-developing with Olle.

The whole game is small. Read it through once, do each step in order, and you'll be in the world in about 10 minutes.

---

## What you're setting up

The prototype is a 2D web game built with **Phaser 3** in vanilla JavaScript. Two players appear as sprites on a shared canvas, walk around, and leave persistent "artifacts" (messages that live in the world) for each other. State is synced via Supabase (auth + realtime + a Postgres database).

It runs in the browser. Anyone with a link can join. No install, no build step for players.

> Olle and I (Claude) discussed your Godot/C# suggestion. Quick take: Phaser+web is the right call for **this** milestone — instant share-link, no installs, easy playtesting. Godot becomes attractive when we hit Phaser's limits (complex physics, large worlds, asset pipelines). Worth revisiting once we know what the game actually wants to be — but not now while everything's still up in the air.

---

## Step 1 — Install prerequisites

You need three things on your machine:

1. **Node.js** (v20 or newer). Download from <https://nodejs.org> — the LTS version is fine. Verify with:
   ```
   node --version
   npm --version
   ```
   Both should print a version number.

2. **Git**. Probably already installed. Verify with `git --version`.

3. **A code editor**. VS Code is the path of least resistance.

## Step 2 — Accept the invitations

Two emails should be in your inbox at `kinten@gmail.com`:

- **Supabase** invite to the `Ollxorg` team — accept this so you can see the database, edit tables, run SQL, etc.
- **GitHub** invite to `Ollxor/LookAtThis` — accept this so you can clone and push.

If either is missing, ping Olle.

## Step 3 — Clone the repo

In a terminal, navigate to wherever you keep code projects, then:

```bash
git clone https://github.com/Ollxor/LookAtThis.git
cd LookAtThis
```

## Step 4 — Install dependencies

```bash
npm install
```

This downloads Phaser, the Supabase client, Vite (dev server), and `concurrently` (which lets `npm run dev` run two things at once). All listed in `package.json`. Takes ~30 seconds.

## Step 5 — Create your `.env.local` file

Olle is sending you three secret values via secure DM. Don't paste them into Slack, email, or anywhere else.

In the project root, copy the example file:

**Mac/Linux:**
```bash
cp .env.example .env.local
```

**Windows PowerShell:**
```powershell
Copy-Item .env.example .env.local
```

Then open `.env.local` in your editor and replace each placeholder with the value Olle sent you:

```
VITE_SUPABASE_URL=...        # which Supabase project to talk to
VITE_SUPABASE_ANON_KEY=...   # public-ish key for browser auth
SUPABASE_SERVICE_ROLE_KEY=...# admin key — only used by the chat-sync script
```

`.env.local` is in `.gitignore` so it will never be committed. Keep it that way.

## Step 6 — Run the game

```bash
npm run dev
```

This starts two things in parallel:

1. **Vite dev server** on <http://localhost:5173>. Open that URL in your browser.
2. **Chat watcher** — a small Node script that subscribes to the messages table and live-appends every new artifact to `chatlog.md`. So when you (or Olle) drops a message in-game, it shows up in the file within seconds. Claude reads `chatlog.md` to know what's been said in the world.

Output from both is interleaved in the terminal, prefixed with `[vite]` or `[chat]`.

## Step 7 — Log in

The login flow is passwordless:

1. Enter your email (`kinten@gmail.com`)
2. Click **Send magic link**
3. Check your email, click the link — it redirects you back into the game
4. First time only: pick a display name. This appears above your sprite.
5. You spawn in the middle of the world

A welcome artifact will appear at top-left (200, 200) — that's your tutorial.

## Step 8 — Controls

- **Move**: Arrow keys or WASD
- **Drop an artifact**: Press `T`, type a message, hit Enter. It saves at your current position and stays there forever (visible to all players).
- **Approach an artifact**: Walk within ~120 pixels and it expands to show the full text + author. Step away and it shrinks back.
- **Cancel typing**: Esc

If Olle is online at the same time, you'll both see each other's blobs moving in real time and any artifacts dropped will appear instantly.

---

## How the code is organized

```
src/main.js              — Auth gate (login screen → name picker → game)
src/auth.js              — Supabase client + login/profile helpers
src/scenes/WorldScene.js — The Phaser scene (rendering, movement, artifacts)
src/chat.js              — Drop new artifacts + load all artifacts on join
src/presence.js          — Live multiplayer (other players' positions)
scripts/watch-chat.js    — Realtime → chatlog.md (runs with `npm run dev`)
scripts/sync-chat.js     — One-shot pull of all messages → chatlog.md
migration.sql            — Database schema (already applied to Supabase)
chatlog.md               — Append-only log of every artifact dropped
CLAUDE.md                — Project bible — what to read first
README.md                — Setup notes
```

Architecture rules from the project:

- **Vanilla JS only.** No TypeScript, no React.
- **Comment generously.** Code should be readable by a non-developer (Olle).
- **No state libraries, no ECS, no abstractions until they're earned.** Three similar lines is better than a premature abstraction.

## Adding your own scene (when you're ready)

1. Copy `src/scenes/WorldScene.js` → `src/scenes/YourScene.js`
2. Change the key at the top: `super({ key: 'YourScene' })`
3. Register it in `src/main.js` — add it to the `scene: [WorldScene, YourScene]` array
4. Transition into it from WorldScene with `this.scene.start('YourScene')`

## Git workflow

```bash
git checkout -b your-feature-name
# edit code
git add -A
git commit -m "describe what you did"
git push -u origin your-feature-name
```

Then open a PR on GitHub. Olle reviews and merges. Vercel auto-deploys from `main`.

---

## Questions / known weirdness

- **Phaser console warnings about audio context** — harmless, ignore.
- **Supabase "lock not released" warning** — harmless auth-internals chatter.
- **Schema cache stale errors** — if you ever see one, run `NOTIFY pgrst, 'reload schema';` in the SQL editor.
- **Messages disappear** — that's the old bubble system. We replaced it with persistent artifacts. If you see ephemeral bubbles, you're on an old branch.

Holler at Olle (or me) if anything blocks you. Welcome aboard.

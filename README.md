# LookAtThis

A surreal 2D exploration game. Milestone 1: a shared canvas where two players walk around and chat.

---

## Setup (step by step)

### 1. Install Node.js

If you don't have it: https://nodejs.org — download the LTS version and install it.

### 2. Clone the repo and install dependencies

```bash
git clone https://github.com/Ollxor/LookAtThis.git
cd LookAtThis
npm install
```

### 3. Set up Supabase

**a. Run the database migration**

1. Go to your Supabase project → **SQL Editor** → **New query**
2. Paste the contents of `migration.sql` into the editor
3. Click **Run**

This creates the `profiles` and `messages` tables.

**b. Enable Email auth**

1. Supabase Dashboard → **Authentication** → **Providers**
2. Make sure **Email** is enabled
3. You can leave "Confirm email" on — magic links handle this automatically

**c. Get your API keys**

Supabase Dashboard → **Settings** → **API**. You need:
- **Project URL** (looks like `https://xxxx.supabase.co`)
- **anon / public** key
- **service_role / secret** key (only for the sync-chat script)

### 4. Create your `.env.local` file

Copy the example file:

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in your three values:

```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
```

### 5. Run it locally

```bash
npm run dev
```

Open http://localhost:5173 — you should see a login screen.
Enter your email, click the magic link in the email, pick a display name, and walk around.

---

## Multiplayer

Open the same URL in two different browsers (or share it with Pontus).
Both players will see each other's sprites moving in real time.

**Controls:**
- Move: Arrow keys or WASD
- Chat: Press `T`, type a message, press `Enter`

---

## Syncing the chat to a file

```bash
npm run sync-chat
```

This pulls all new messages from Supabase and appends them to `chatlog.md`.
Commit `chatlog.md` to the repo so Claude can read what's been said in the game.

---

## Deploying to Vercel

1. Push the repo to GitHub (it should already be there)
2. Go to https://vercel.com → **Add New Project** → import `LookAtThis`
3. Vercel will auto-detect Vite. Click **Deploy**
4. After the first deploy, go to **Settings → Environment Variables** and add your three `.env.local` variables there too (Vercel needs them for the live build)
5. Redeploy — the live site will work now

From this point on, every push to `main` auto-deploys.

---

## Adding a new scene

New rooms or areas of the world live in `src/scenes/`.

1. Copy `src/scenes/WorldScene.js` → `src/scenes/YourScene.js`
2. Change the scene key at the top: `super({ key: 'YourScene' })`
3. Register it in `src/main.js` — add it to the `scene: [WorldScene, YourScene]` array
4. To move a player into your scene from WorldScene: `this.scene.start('YourScene')`
5. Update this README with a short description of what the scene is

---

## Project structure

```
src/main.js              — Auth flow + Phaser launch
src/auth.js              — Login helpers
src/chat.js              — Chat input + speech bubbles
src/presence.js          — Live player positions
src/scenes/WorldScene.js — The main world
scripts/sync-chat.js     — Writes chatlog.md
migration.sql            — Database setup (run once in Supabase)
chatlog.md               — In-game chat history (committed)
CLAUDE.md                — Context file for Claude Code sessions
```

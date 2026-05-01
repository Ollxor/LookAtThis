// scripts/watch-chat.js — Live-stream new artifacts into chatlog.md.
//
// Runs continuously alongside the dev server (started by `npm run dev`).
// On startup it catches up on any messages newer than the cursor, then
// subscribes to Supabase Realtime and appends each new artifact as it's dropped.
//
// This means chatlog.md is always up-to-date and Claude (or anything else)
// can just read it to see everything that's been said in the world.

import { createClient } from '@supabase/supabase-js'
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'fs'
import { resolve } from 'path'

// ── Load .env.local without any extra dependencies ────────────────────────────

const envPath = resolve('.env.local')
if (!existsSync(envPath)) {
  console.error('[chat] .env.local not found — copy .env.example and fill it in')
  process.exit(1)
}

const env = {}
readFileSync(envPath, 'utf8').split('\n').forEach(line => {
  const m = line.match(/^([^#\s][^=]*)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim()
})

const supabaseUrl    = env['VITE_SUPABASE_URL']
const serviceRoleKey = env['SUPABASE_SERVICE_ROLE_KEY']

if (!supabaseUrl || !serviceRoleKey) {
  console.error('[chat] missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
})

// ── Paths ─────────────────────────────────────────────────────────────────────

const chatlogPath = resolve('chatlog.md')
const cursorPath  = resolve('.chatlog-cursor')

if (!existsSync(chatlogPath)) {
  writeFileSync(chatlogPath, '# Chatlog\n\nLive-streamed from the game world by `npm run dev`.\n\n---\n', 'utf8')
}

let since = existsSync(cursorPath)
  ? readFileSync(cursorPath, 'utf8').trim()
  : '1970-01-01T00:00:00.000Z'

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatEntry(msg) {
  const dt = new Date(msg.created_at)
  const dateStr = dt.toISOString().slice(0, 16).replace('T', ' ') // "YYYY-MM-DD HH:MM"
  return `\n## ${dateStr} — ${msg.display_name}\n${msg.content}\n`
}

function appendMessage(msg) {
  appendFileSync(chatlogPath, formatEntry(msg), 'utf8')
  writeFileSync(cursorPath, msg.created_at, 'utf8')
  since = msg.created_at
}

// ── Step 1: catch up on anything that happened while we were away ────────────

const { data: missed, error } = await supabase
  .from('messages')
  .select('id, display_name, content, created_at')
  .gt('created_at', since)
  .order('created_at', { ascending: true })

if (error) {
  console.error('[chat] catch-up failed:', error.message)
  process.exit(1)
}

if (missed.length > 0) {
  missed.forEach(appendMessage)
  console.log(`[chat] caught up — ${missed.length} message(s) appended`)
} else {
  console.log('[chat] up to date')
}

// ── Step 2: subscribe to live inserts ────────────────────────────────────────

console.log('[chat] watching for new artifacts…')

supabase
  .channel('chatlog-watch')
  .on(
    'postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'messages' },
    (payload) => {
      const msg = payload.new
      // Avoid double-appending if the catch-up already grabbed it
      if (msg.created_at <= since) return
      appendMessage(msg)
      console.log(`[chat] + ${msg.display_name}: ${String(msg.content).slice(0, 60)}`)
    }
  )
  .subscribe((status) => {
    if (status === 'SUBSCRIBED') console.log('[chat] connected to realtime')
  })

// Keep the process alive — Node would exit otherwise since there's no event loop work
process.stdin.resume()

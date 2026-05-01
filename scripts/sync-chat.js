// scripts/sync-chat.js — Pull new messages from Supabase and append to chatlog.md
//
// Run with: npm run sync-chat
//
// This script reads your .env.local, connects to Supabase using the service role key
// (which bypasses all access rules), fetches messages newer than the last sync,
// and appends them to chatlog.md. The cursor (last-synced timestamp) lives in
// .chatlog-cursor so only new messages are ever appended.
//
// Once synced, you or Claude can read chatlog.md to see what's been said in the game.

import { createClient } from '@supabase/supabase-js'
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'fs'
import { resolve }  from 'path'

// ── Load .env.local without any extra dependencies ────────────────────────────

const envPath = resolve('.env.local')

if (!existsSync(envPath)) {
  console.error('❌  .env.local not found.')
  console.error('    Copy .env.example to .env.local and fill in your Supabase credentials.')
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
  console.error('❌  Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

// ── Connect using the service role key ───────────────────────────────────────
// The service role key bypasses Row Level Security — only use it in server scripts,
// never in browser code.

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false }
})

// ── Read the cursor (timestamp of the last message we've already synced) ──────

const cursorPath = resolve('.chatlog-cursor')
const since = existsSync(cursorPath)
  ? readFileSync(cursorPath, 'utf8').trim()
  : '1970-01-01T00:00:00.000Z'

// ── Fetch messages newer than the cursor ──────────────────────────────────────

const { data: messages, error } = await supabase
  .from('messages')
  .select('id, display_name, content, created_at')
  .gt('created_at', since)
  .order('created_at', { ascending: true })

if (error) {
  console.error('❌  Supabase error:', error.message)
  process.exit(1)
}

if (messages.length === 0) {
  console.log('✓  No new messages since', since)
  process.exit(0)
}

// ── Format and append to chatlog.md ──────────────────────────────────────────

const chatlogPath = resolve('chatlog.md')

// Create the file with a header if it doesn't exist yet
if (!existsSync(chatlogPath)) {
  writeFileSync(chatlogPath, '# Chatlog\n\nMessages from the game world.\n\n---\n', 'utf8')
}

const entries = messages.map(msg => {
  const dt = new Date(msg.created_at)
  const dateStr = dt.toISOString().slice(0, 16).replace('T', ' ') // "YYYY-MM-DD HH:MM"
  return `\n## ${dateStr} — ${msg.display_name}\n${msg.content}\n`
}).join('')

appendFileSync(chatlogPath, entries, 'utf8')

// ── Update the cursor to the timestamp of the last appended message ───────────

const latestTimestamp = messages[messages.length - 1].created_at
writeFileSync(cursorPath, latestTimestamp, 'utf8')

console.log(`✓  Appended ${messages.length} message(s) to chatlog.md`)

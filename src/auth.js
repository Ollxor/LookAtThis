// auth.js — Supabase client, magic-link login, and profile management.
// This module is imported by main.js and all game modules that need Supabase.

import { createClient } from '@supabase/supabase-js'

// Vite replaces import.meta.env.* at build time with the values from .env.local
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

// Sends a magic link to the given email address.
// The link redirects back to this page, and Supabase handles the session automatically.
export async function sendMagicLink(email) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin }
  })
  if (error) throw error
}

// Returns the currently logged-in user object, or null if not logged in.
export async function getUser() {
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

// Fetches the profile row for a given user ID.
// Returns null (not an error) if the profile doesn't exist yet.
export async function getProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', userId)
    .single()

  // PGRST116 = "no rows returned" — that just means they haven't set a name yet
  if (error && error.code !== 'PGRST116') throw error
  return data
}

// Creates a new profile row for the current user with their chosen display name.
// Also drops a welcome artifact in the world so brand-new visitors learn the controls
// without breaking the in-world feel — the tutorial IS the first artifact you see.
export async function createProfile(userId, displayName) {
  const { error } = await supabase
    .from('profiles')
    .insert({ id: userId, display_name: displayName })
  if (error) throw error

  // Place a welcome artifact near the top-left of the world.
  // Each new traveler leaves their own welcome — over time they accumulate
  // as a little patch of greetings, which feels right for the project.
  await supabase.from('messages').insert({
    user_id: userId,
    display_name: displayName,
    content: 'Welcome! Walk around with WASD or arrow keys. Press T to leave your own artifact here.',
    position_x: 200,
    position_y: 200,
  })
}

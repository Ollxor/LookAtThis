// main.js — Entry point. Manages the auth flow, then launches the Phaser game.
//
// Flow:
//   1. Page loads → check Supabase session
//   2. No session  → show login screen (email + magic link)
//   3. Has session, no profile → show name picker (first time only)
//   4. Has session + profile   → launch Phaser with the world scene

import Phaser from 'phaser'
import { supabase, sendMagicLink, getProfile, createProfile } from './auth.js'
import WorldScene from './scenes/WorldScene.js'

// ── Grab all the HTML overlay elements we'll show/hide ────────────────────────

const authOverlay    = document.getElementById('auth-overlay')
const emailInput     = document.getElementById('email-input')
const authBtn        = document.getElementById('auth-btn')
const authMessage    = document.getElementById('auth-message')

const profileOverlay = document.getElementById('profile-overlay')
const nameInput      = document.getElementById('name-input')
const nameBtn        = document.getElementById('name-btn')

// ── Magic-link login form ─────────────────────────────────────────────────────

authBtn.addEventListener('click', async () => {
  const email = emailInput.value.trim()
  if (!email) return

  authBtn.disabled = true
  authMessage.textContent = 'Sending…'

  try {
    await sendMagicLink(email)
    authMessage.textContent = 'Check your email — a magic link is on its way!'
    emailInput.style.display = 'none'
    authBtn.style.display = 'none'
  } catch (err) {
    authMessage.textContent = 'Something went wrong: ' + err.message
    authBtn.disabled = false
  }
})

// Also allow pressing Enter in the email field
emailInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') authBtn.click()
})

// ── Profile / display-name form ───────────────────────────────────────────────

nameBtn.addEventListener('click', async () => {
  const name = nameInput.value.trim()
  if (!name) return

  nameBtn.disabled = true

  try {
    const { data: { user } } = await supabase.auth.getUser()
    await createProfile(user.id, name)
    profileOverlay.classList.add('hidden')
    launchGame(user.id, name)
  } catch (err) {
    console.error('Could not save profile:', err)
    nameBtn.disabled = false
  }
})

nameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') nameBtn.click()
})

// ── Auth state listener ───────────────────────────────────────────────────────
// onAuthStateChange fires once immediately on page load with the current session,
// and again whenever the user signs in or out (including after clicking a magic link).

supabase.auth.onAuthStateChange(async (event, session) => {
  // If the session has expired, Supabase sometimes hangs trying to refresh.
  // Clear it and force a fresh login instead of showing a silent blank screen.
  if (session && session.expires_at && session.expires_at * 1000 < Date.now()) {
    await supabase.auth.signOut()
    authOverlay.classList.remove('hidden')
    return
  }

  if (!session) {
    // Not logged in — show the login screen
    authOverlay.classList.remove('hidden')
    return
  }

  // Logged in — hide login screen
  authOverlay.classList.add('hidden')

  try {
    const profile = await getProfile(session.user.id)
    if (!profile) {
      // First visit — ask for a display name
      profileOverlay.classList.remove('hidden')
    } else {
      // Returning player — go straight into the game
      launchGame(session.user.id, profile.display_name)
    }
  } catch (err) {
    // Most likely cause: the database tables haven't been created yet.
    // Go to Supabase Dashboard → SQL Editor and run migration.sql.
    authOverlay.classList.remove('hidden')
    authMessage.textContent = 'DB error: ' + err.message + ' — have you run migration.sql?'
    emailInput.style.display = 'none'
    authBtn.style.display = 'none'
    console.error('Auth error:', err)
  }
})

// ── Game launch ───────────────────────────────────────────────────────────────

let gameStarted = false

function launchGame(userId, displayName) {
  // Guard against calling this twice (onAuthStateChange can fire multiple times)
  if (gameStarted) return
  gameStarted = true

  const config = {
    type: Phaser.AUTO,           // use WebGL if available, canvas otherwise
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#1a1a2e',
    scene: [WorldScene],
    // Pass user info into the first scene via the global registry
    callbacks: {
      preBoot: (game) => {
        game.registry.set('userId', userId)
        game.registry.set('displayName', displayName)
      }
    }
  }

  new Phaser.Game(config)
}

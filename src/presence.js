// presence.js — Supabase Realtime presence.
// Tracks every player's position and keeps sprites in sync across all browsers.
//
// Supabase "presence" is like a shared key-value store that updates in real time.
// Each client "tracks" their own state; everyone else sees all states via presenceState().

import { supabase } from './auth.js'

export function setupPresence(scene) {
  // One Realtime channel for the whole world
  const channel = supabase.channel('world-presence', {
    config: {
      presence: { key: scene.userId } // each user is identified by their userId
    }
  })

  // 'sync' fires whenever any player's presence data changes (join, leave, or update)
  channel.on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState()
    // state = { [userId]: [{ displayName, x, y, ... }], ... }

    Object.entries(state).forEach(([userId, presences]) => {
      if (userId === scene.userId) return // skip ourselves
      const latest = presences[0]        // take the most recent state for this user
      scene.updateOtherPlayer(userId, latest.displayName, latest.x, latest.y)
    })
  })

  // 'leave' fires when a player closes their tab or loses connection
  channel.on('presence', { event: 'leave' }, ({ key: userId }) => {
    scene.removeOtherPlayer(userId)
  })

  channel.subscribe(async (status) => {
    if (status !== 'SUBSCRIBED') return

    // Announce ourselves with our starting position
    await channel.track({
      displayName: scene.displayName,
      x: scene.player.x,
      y: scene.player.y,
    })
  })

  // ── Position broadcasting, throttled to ~10 updates per second ───────────────
  // We don't need to send every single pixel move — 10/sec is smooth enough.
  let lastBroadcast = 0

  scene.events.on('playerMoved', ({ x, y }) => {
    const now = Date.now()
    if (now - lastBroadcast < 100) return // 100 ms between broadcasts = 10/sec max
    lastBroadcast = now

    channel.track({
      displayName: scene.displayName,
      x: Math.round(x),
      y: Math.round(y),
    })
  })
}

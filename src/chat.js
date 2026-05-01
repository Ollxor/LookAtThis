// chat.js — Drop persistent artifacts in the world.
//
// Press T to open a text input at the bottom of the screen.
// Enter drops an artifact at your current position; Esc cancels.
// Artifacts are saved to the Supabase 'messages' table and visible to everyone forever.
// On load, every existing artifact is rendered at its stored position.

import { supabase } from './auth.js'

export function setupChat(scene) {
  // Render every artifact that already exists in the world
  loadAllArtifacts(scene)

  // Listen for new artifacts dropped by other players in real time
  supabase
    .channel('messages-live')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      (payload) => {
        const msg = payload.new
        // We already drew our own artifact locally on send, so skip the echo
        if (msg.user_id === scene.userId) return
        scene.createArtifact(msg)
      }
    )
    .subscribe()

  // ── Chat input (DOM overlay, not a Phaser element) ────────────────────────
  // We use a real <input> so the browser handles typing normally —
  // Phaser's keyboard manager would otherwise intercept certain keys.

  const wrap = document.createElement('div')
  wrap.style.cssText = `
    display: none;
    position: fixed;
    bottom: 36px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 50;
  `

  const input = document.createElement('input')
  input.type = 'text'
  input.maxLength = 200
  input.placeholder = 'Leave an artifact here…   Enter to drop   Esc to cancel'
  input.style.cssText = `
    width: 460px;
    padding: 10px 16px;
    font-size: 14px;
    font-family: monospace;
    background: rgba(10, 10, 30, 0.92);
    color: #eee;
    border: 1px solid #6060c0;
    border-radius: 999px;
    outline: none;
  `

  wrap.appendChild(input)
  document.body.appendChild(wrap)

  // Open chat when T is pressed (ignored if already open)
  scene.input.keyboard.on('keydown-T', () => {
    if (scene.chatOpen) return
    scene.chatOpen = true
    wrap.style.display = 'block'
    input.focus()
    // Stop Phaser from calling preventDefault() on keystrokes,
    // so characters actually reach the <input> element
    scene.input.keyboard.disableGlobalCapture()
  })

  input.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter') {
      const content = input.value.trim()
      if (content) await dropArtifact(scene, content)
      closeChat()
    } else if (e.key === 'Escape') {
      closeChat()
    }
  })

  function closeChat() {
    scene.chatOpen = false
    input.value = ''
    wrap.style.display = 'none'
    // Re-enable Phaser's keyboard capture so arrow keys work again
    scene.input.keyboard.enableGlobalCapture()
  }
}

// ── Dropping artifacts ────────────────────────────────────────────────────────

async function dropArtifact(scene, content) {
  const message = {
    user_id:      scene.userId,
    display_name: scene.displayName,
    content,
    position_x:   Math.round(scene.player.x),
    position_y:   Math.round(scene.player.y),
  }

  // Render locally right away so it feels instant
  scene.createArtifact(message)

  // Persist so everyone else (and future visitors) see it too
  const { error } = await supabase.from('messages').insert(message)
  if (error) console.error('Failed to save artifact:', error.message)
}

// ── History on load ───────────────────────────────────────────────────────────

async function loadAllArtifacts(scene) {
  const { data: messages, error } = await supabase
    .from('messages')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) { console.error('Failed to load artifacts:', error.message); return }

  messages.forEach(msg => scene.createArtifact(msg))
}

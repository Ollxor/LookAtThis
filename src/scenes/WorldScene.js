// WorldScene.js — The main game world. Players walk around and leave artifacts.
//
// Artifacts are persistent message-objects that live in the world.
// From a distance they show as a small glowing dot with a short title.
// When the player gets close, they expand to show the full content + author.
//
// To add a new scene: copy this file, change the key in super({ key: '...' }),
// register it in main.js's scene array, and document it in README.md.

import { setupPresence } from '../presence.js'
import { setupChat }     from '../chat.js'

export default class WorldScene extends Phaser.Scene {

  constructor() {
    super({ key: 'WorldScene' })
  }

  create() {
    // Pull user info that was stored in the registry by main.js before Phaser launched
    this.userId      = this.registry.get('userId')
    this.displayName = this.registry.get('displayName')

    // Whether the chat input is open — movement is blocked while true
    this.chatOpen = false

    // Other connected players, keyed by their userId.
    // Shape: { [userId]: { sprite, nameText } }
    this.otherPlayers = {}

    // Every artifact in the world. Each item has the shape created in createArtifact().
    this.artifacts = []

    // ── World ────────────────────────────────────────────────────────────────
    this.drawBackground()

    // ── Local player ─────────────────────────────────────────────────────────
    const startX = this.scale.width  / 2
    const startY = this.scale.height / 2

    this.player = this.makeSprite(startX, startY, 0x7ec8e3) // light blue = you

    this.nameText = this.add.text(startX, startY - 34, this.displayName, {
      fontSize: '12px',
      color: '#ffffff',
      fontFamily: 'monospace',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(5)

    // ── Keyboard input ───────────────────────────────────────────────────────
    this.cursors = this.input.keyboard.createCursorKeys()
    this.wasd    = this.input.keyboard.addKeys({
      up:    Phaser.Input.Keyboard.KeyCodes.W,
      down:  Phaser.Input.Keyboard.KeyCodes.S,
      left:  Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
    })

    // ── Multiplayer + chat ───────────────────────────────────────────────────
    setupPresence(this)
    setupChat(this)
  }

  // Called every frame by Phaser's game loop
  update() {
    this.handleMovement()
    this.updateArtifacts()
  }

  // ── Movement ─────────────────────────────────────────────────────────────

  handleMovement() {
    if (this.chatOpen) return // don't move while the chat input is open

    const speed = 3
    let moved = false

    if (this.cursors.left.isDown  || this.wasd.left.isDown)  { this.player.x -= speed; moved = true }
    if (this.cursors.right.isDown || this.wasd.right.isDown) { this.player.x += speed; moved = true }
    if (this.cursors.up.isDown    || this.wasd.up.isDown)    { this.player.y -= speed; moved = true }
    if (this.cursors.down.isDown  || this.wasd.down.isDown)  { this.player.y += speed; moved = true }

    // Keep name tag glued above the sprite
    this.nameText.x = this.player.x
    this.nameText.y = this.player.y - 34

    // Let presence.js know so it can broadcast our position
    if (moved) {
      this.events.emit('playerMoved', { x: this.player.x, y: this.player.y })
    }
  }

  // ── World drawing ─────────────────────────────────────────────────────────

  drawBackground() {
    const w = this.scale.width
    const h = this.scale.height
    const g = this.add.graphics()

    // Subtle grid — gives a sense of scale as you walk around
    g.lineStyle(1, 0x2a2a4e, 0.5)
    for (let x = 0; x < w; x += 80) g.lineBetween(x, 0, x, h)
    for (let y = 0; y < h; y += 80) g.lineBetween(0, y, w, y)

    // A few dark blobs to suggest geography — replace with real art later
    g.fillStyle(0x16213e)
    g.fillCircle(w * 0.15, h * 0.6,  90)
    g.fillCircle(w * 0.7,  h * 0.25, 70)
    g.fillCircle(w * 0.45, h * 0.8,  50)
  }

  // ── Sprite factory ────────────────────────────────────────────────────────

  // Creates a simple circle sprite using Phaser's built-in graphics.
  // No image files needed — just colored shapes.
  makeSprite(x, y, color) {
    const g = this.add.graphics({ x, y })
    g.fillStyle(color, 1)
    g.fillCircle(0, 0, 16)
    g.fillStyle(0xffffff, 0.5)
    g.fillCircle(-4, -5, 5) // eye-like dot for a vague sense of direction
    g.setDepth(4)
    return g
  }

  // ── Other players ─────────────────────────────────────────────────────────

  // Called by presence.js when a remote player's position arrives
  updateOtherPlayer(userId, displayName, x, y) {
    if (!this.otherPlayers[userId]) {
      // First time seeing this player — create their sprite
      const sprite   = this.makeSprite(x, y, 0xe3c87e) // gold = someone else
      const nameText = this.add.text(x, y - 34, displayName, {
        fontSize: '12px',
        color: '#ffffff',
        fontFamily: 'monospace',
        stroke: '#000000',
        strokeThickness: 3,
      }).setOrigin(0.5).setDepth(5)

      this.otherPlayers[userId] = { sprite, nameText }
    }

    const other = this.otherPlayers[userId]
    other.sprite.x   = x
    other.sprite.y   = y
    other.nameText.x = x
    other.nameText.y = y - 34
  }

  // Called by presence.js when a player disconnects
  removeOtherPlayer(userId) {
    const other = this.otherPlayers[userId]
    if (!other) return
    other.sprite.destroy()
    other.nameText.destroy()
    delete this.otherPlayers[userId]
  }

  // ── Artifacts ─────────────────────────────────────────────────────────────

  // Drops a persistent artifact at the message's stored position.
  // From far away: small glowing dot + a short title.
  // From close up: the full message + the author's name.
  createArtifact(message) {
    const x = message.position_x ?? 0
    const y = message.position_y ?? 0

    const container = this.add.container(x, y).setDepth(2)

    // The visible "thing" — a soft glowing dot. Always visible.
    const halo = this.add.circle(0, 0, 13, 0xffeeaa, 0.18)
    const dot  = this.add.circle(0, 0, 5,  0xffeeaa, 1.0)

    // Short title shown below the dot when the player is far away.
    const titleText = this.add.text(0, 14, this.truncate(message.content, 22), {
      fontSize: '11px',
      color: '#ddddff',
      fontFamily: 'monospace',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5, 0)

    // Full content card — hidden until the player approaches.
    const fullText = this.add.text(0, -14, message.content, {
      fontSize: '13px',
      color: '#111111',
      fontFamily: 'monospace',
      backgroundColor: '#fff8e0',
      padding: { x: 12, y: 10 },
      align: 'center',
      wordWrap: { width: 220, useAdvancedWrap: true },
    }).setOrigin(0.5, 1).setVisible(false)

    // Author tag — also only shown when expanded.
    const author = this.add.text(0, 16, '— ' + message.display_name, {
      fontSize: '10px',
      color: '#aaaaaa',
      fontFamily: 'monospace',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5, 0).setVisible(false)

    container.add([halo, dot, titleText, fullText, author])

    // Subtle pulse on the halo so artifacts feel alive
    this.tweens.add({
      targets: halo,
      alpha: { from: 0.18, to: 0.06 },
      duration: 1800,
      yoyo: true,
      repeat: -1,
    })

    this.artifacts.push({
      x, y,
      container,
      titleText, fullText, author,
      expanded: false,
    })
  }

  // Cuts content down to a short title for the "far away" view
  truncate(text, max) {
    if (text.length <= max) return text
    return text.slice(0, max).trim() + '…'
  }

  // Each frame: check distance from player to every artifact and toggle expanded view
  updateArtifacts() {
    const px = this.player.x
    const py = this.player.y
    const expandRadius = 120

    for (const a of this.artifacts) {
      const dx = a.x - px
      const dy = a.y - py
      const dist = Math.sqrt(dx * dx + dy * dy)
      const shouldExpand = dist < expandRadius

      if (shouldExpand && !a.expanded) {
        a.expanded = true
        a.titleText.setVisible(false)
        a.fullText.setVisible(true)
        a.author.setVisible(true)
        // Tiny pop-in tween for feel
        a.fullText.setScale(0.85)
        this.tweens.add({ targets: a.fullText, scale: 1, duration: 160, ease: 'Back.Out' })
      } else if (!shouldExpand && a.expanded) {
        a.expanded = false
        a.titleText.setVisible(true)
        a.fullText.setVisible(false)
        a.author.setVisible(false)
      }
    }
  }
}

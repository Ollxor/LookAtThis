import { defineConfig } from 'vite'

export default defineConfig({
  base: '/',
  build: {
    // Phaser is large — raise the warning threshold so the build doesn't complain
    chunkSizeWarningLimit: 2500,
  }
})

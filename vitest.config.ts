import { defineConfig } from 'vitest/config'

// Config propia (separada de vite.config.ts) para no cargar VitePWA/Tailwind en los tests.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
  },
})

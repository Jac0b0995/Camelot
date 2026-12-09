import { defineConfig } from 'vitest/config'

// Config propia (separada de vite.config.ts) para no cargar VitePWA/Tailwind en los tests.
export default defineConfig({
  test: {
    environment: 'node',
    // Mitiga el fallo transitorio observado en Node 24 (ver deferred-work.md).
    retry: 1,
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
  },
})

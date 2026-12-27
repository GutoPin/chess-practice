import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [svelte()],
  // Los JSON de aperturas y ejercicios pesan a propósito.
  build: { chunkSizeWarningLimit: 2000 },
  test: { include: ['src/**/*.test.ts'], maxWorkers: 2 },
})

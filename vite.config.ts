/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/unit/setup.ts'],
    // Fixed zone so date math in tests is reproducible on any machine.
    env: { TZ: 'America/Indiana/Indianapolis' },
    coverage: { include: ['src/**'], exclude: ['src/main.tsx'], reporter: ['text', 'html'] },
  },
});

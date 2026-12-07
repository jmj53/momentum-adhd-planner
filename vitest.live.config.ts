import { defineConfig } from 'vitest/config';

// Live checks against the real Claude API. Costs a few cents per run.
// Run with: ANTHROPIC_API_KEY=sk-ant-... npm run test:live
export default defineConfig({
  test: {
    include: ['tests/live/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120_000,
    passWithNoTests: true,
  },
});

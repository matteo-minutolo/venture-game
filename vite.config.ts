import { availableParallelism } from 'node:os';
import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  // Relative paths, so the build works at any address.
  base: './',
  plugins: [react()],
  worker: { format: 'es' as const },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    // Soak tests are slow: they run only with `npm run test:soak`.
    exclude: [...configDefaults.exclude, ...(mode === 'soak' ? [] : ['tests/soak/**'])],
    // They only compute: a file on every core, where the default leaves one free.
    ...(mode === 'soak' ? { maxWorkers: availableParallelism() } : {}),
    // Only when their games are played apart (scripts/prove): the plain command does not see it.
    ...(mode === 'soak' && process.env.SOAK_GAMES ? { setupFiles: ['tests/soak/checks.ts'] } : {}),
  },
}));

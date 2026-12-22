import { defineConfig, devices } from '@playwright/test';
import { DEV_PORT } from './e2e/helpers';

const url = 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: url,
    trace: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
    },
  ],
  webServer: [
    {
      command: 'npm run build && npm run preview -- --port 4173 --strictPort',
      url,
      // Always test a fresh build.
      reuseExistingServer: false,
    },
    {
      // The only one with the ready-made worlds of e2e/worlds.ts.
      command: `npm run dev -- --port ${DEV_PORT} --strictPort`,
      url: `http://localhost:${DEV_PORT}`,
      reuseExistingServer: false,
    },
  ],
});

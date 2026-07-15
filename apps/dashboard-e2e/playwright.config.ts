import { defineConfig, devices } from '@playwright/test';
import { nxE2EPreset } from '@nx/playwright/preset';
import { workspaceRoot } from '@nx/devkit';

const baseURL = process.env['BASE_URL'] || 'http://localhost:4200';

export default defineConfig({
  ...nxE2EPreset(__filename, { testDir: './src' }),
  globalSetup: require.resolve('./src/global-setup.ts'),
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  // Both the API (seeded onto a fresh e2e database) and the Angular dev
  // server come up before the suite runs. Rate limiting is disabled for the
  // run so repeated logins across specs don't trip the throttle.
  webServer: [
    {
      command: 'node dist/apps/api/main.js',
      url: 'http://localhost:3000/api/auth/me',
      reuseExistingServer: !process.env.CI,
      cwd: workspaceRoot,
      timeout: 120_000,
      env: {
        DB_PATH: 'data/e2e.sqlite',
        RESET_DB: 'true',
        SEED_ON_BOOT: 'true',
        NODE_ENV: 'test',
        THROTTLE_DISABLED: 'true',
        JWT_SECRET: 'e2e-secret-not-for-production',
        JWT_EXPIRES_IN: '15m',
        CORS_ORIGIN: 'http://localhost:4200',
      },
    },
    {
      command: 'npx nx run dashboard:serve',
      url: 'http://localhost:4200',
      reuseExistingServer: !process.env.CI,
      cwd: workspaceRoot,
      timeout: 120_000,
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});

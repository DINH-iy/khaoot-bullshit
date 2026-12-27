import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e', fullyParallel: false, workers: 1, retries: 0,
  timeout: 45000, expect: { timeout: 10000 }, reporter: 'list',
  // Rooms animate; tests check a settled page, so motion is reduced (the look test turns it back on).
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure', contextOptions: { reducedMotion: 'reduce' },
    // A new scene opens as it is, without its steps; scene-setup.spec.ts switches them on.
    storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4173', localStorage: [{ name: 'party.editor.sceneSteps', value: 'off' }] }] } },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'android-chrome', use: { ...devices['Pixel 5'] } },
  ],
  webServer: { command: 'node apps/server/dist/index.js', url: 'http://127.0.0.1:4173/api/health/live', reuseExistingServer: false, timeout: 20000 },
});

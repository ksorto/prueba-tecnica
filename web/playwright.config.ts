import { defineConfig, devices } from '@playwright/test';

// La suite de UI recorre el Front de verdad contra la API real: la API y la BD tienen que estar
// arriba y cargadas (ver README, «Pruebas»). El Front lo levanta Playwright si no está corriendo.
export default defineConfig({
  testDir: './e2e',
  // Los tests comparten la BD (crean y borran productos): en serie, para no pisarse.
  workers: 1,
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3001/login',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});

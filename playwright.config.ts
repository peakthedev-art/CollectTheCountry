import { defineConfig, devices } from '@playwright/test';

// Utilise le Chrome installé sur la machine (aucun navigateur à télécharger).
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:8010', channel: 'chrome' },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'telephone', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 }, channel: 'chrome' } },
  ],
  // Port dédié, jamais réutilisé : npm run dev (port 8000) peut être occupé par un autre projet.
  webServer: { command: 'npx vite --port 8010 --strictPort --bypass-lock', url: 'http://localhost:8010', reuseExistingServer: false, timeout: 60_000 },
});

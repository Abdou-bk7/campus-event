// Tests fonctionnels de bout en bout (E2E) : un vrai navigateur parcourt toute l'application.
//   npm test            -> exécution rapide, navigateur invisible
//   npm run test:demo   -> navigateur visible et ralenti (pour la démonstration)
//   npm run report      -> rapport HTML avec une capture d'écran de chaque étape
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,               // les tests forment un scénario : ils s'exécutent dans l'ordre
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'chrome',      // utilise le Google Chrome installé (pas de téléchargement)
    screenshot: 'on',
    trace: 'retain-on-failure',
    launchOptions: { slowMo: Number(process.env.SLOWMO) || 0 },
  },
  // Démarre l'API (MongoDB en mémoire + seed) et le frontend s'ils ne tournent pas déjà
  webServer: [
    {
      command: 'npm run dev:memory',
      cwd: '../server',
      url: 'http://localhost:5000/api/health',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm run dev',
      cwd: '../client',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});

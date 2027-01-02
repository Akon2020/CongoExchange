import { defineConfig } from '@playwright/test';

/** `PORT_PARCOURS` évite un conflit avec un autre projet qui utilise déjà le port. */
const PORT = Number(process.env.PORT_PARCOURS ?? 3100);

const formats = {
  mobile: { width: 390, height: 844 },
  tablette: { width: 768, height: 1024 },
  bureau: { width: 1440, height: 960 },
};

/** Les parcours s'exécutent sur le résultat de `npm run build`, comme en production. */
export default defineConfig({
  testDir: 'tests/parcours',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: process.env.CI ? 'retain-on-failure' : 'off' },
  webServer: {
    command: 'npm start',
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}`,
  },
  projects: Object.entries(formats).flatMap(([format, viewport]) =>
    (['light', 'dark'] as const).map((colorScheme) => ({
      name: `${format}-${colorScheme === 'light' ? 'clair' : 'sombre'}`,
      // Ces parcours ne dépendent pas du thème : ils sont vérifiés en clair seulement.
      testIgnore: colorScheme === 'dark' ? /(navigation|configuration|actifs|identite|clients|echanges|suivi)\.spec/ : [],
      use: { viewport, colorScheme },
    })),
  ),
});

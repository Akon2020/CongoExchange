import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': `${import.meta.dirname}/src` } },
  test: {
    server: { deps: { inline: ['next-intl'] } },
    projects: [
      {
        extends: true,
        test: { name: 'logique', environment: 'node', include: ['tests/unitaires/**/*.test.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'composants',
          environment: 'jsdom',
          include: ['tests/unitaires/**/*.test.tsx'],
          setupFiles: ['tests/unitaires/preparation.ts'],
        },
      },
    ],
  },
});

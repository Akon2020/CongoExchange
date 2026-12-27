import type { NextConfig } from 'next';
import creerPluginIntl from 'next-intl/plugin';

const enTetesSecurite = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    optimizePackageImports: ['@phosphor-icons/react/ssr'],
  },
  headers: () => Promise.resolve([{ source: '/:chemin*', headers: enTetesSecurite }]),
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default creerPluginIntl('./src/i18n/request.ts')(nextConfig);

# apps/web

Application web de Congo Exchange : site public, espace client et back-office (`/admin`).

Stack prévue : Next.js (App Router), React, TypeScript, Tailwind CSS alimenté par les tokens du design system, TanStack Query, react-hook-form et zod, next-intl, next-themes.

État : application non initialisée. Les maquettes de référence sont dans `docs/design/04-ecrans-web` ; l'architecture et les étapes sont décrites dans `CLAUDE.md`.

Cette application est indépendante : elle ne communique avec les données qu'à travers l'API documentée, et n'importe aucun fichier de `apps/api` ou `apps/mobile`.

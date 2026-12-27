# apps/mobile

Application mobile client de Congo Exchange, publiée sur Google Play (Android) et l'App Store (iOS).

Stack prévue : React Native, Expo (expo-router, EAS Build et EAS Submit), TypeScript, TanStack Query, zustand, expo-secure-store.

État : application non initialisée. Les maquettes de référence sont dans `docs/design/03-ecrans-mobile` et les tokens dans `docs/design/02-design-system/tokens` ; l'architecture et les étapes sont décrites dans `CLAUDE.md`.

Cette application est indépendante : elle ne communique avec les données qu'à travers l'API documentée, et n'importe aucun fichier de `apps/api` ou `apps/web`.

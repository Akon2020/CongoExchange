# apps/api

API de Congo Exchange : seul point d'accès à la base MySQL et aux règles métier, utilisée par `apps/web` et `apps/mobile`.

Stack prévue : Node.js LTS, Express, TypeScript, Sequelize, MySQL 8, zod, Swagger UI (OpenAPI 3.1), pino, Jest et Supertest.

État : application non initialisée. La structure, les conventions et les étapes de construction sont décrites dans `CLAUDE.md` (sections API et Feuille de route). Le schéma de référence de la base est `docs/base-de-donnees/congo-exchange-base-de-donnees.sql`.

Cette application est indépendante : son propre `package.json`, ses dépendances, sa configuration TypeScript et ses variables d'environnement. Aucun import depuis `apps/web` ou `apps/mobile`.

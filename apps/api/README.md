# apps/api

API de Congo Exchange : seul point d'accès à la base MySQL et aux règles métier, utilisée par `apps/web` et `apps/mobile`.

État : socle technique en place (phase 1.1). Aucune fonctionnalité métier n'est encore développée. Les conventions et la feuille de route sont dans `CLAUDE.md`, à la racine du dépôt.

## Démarrer

Prérequis : Node.js 22.13 ou plus récent, MySQL 8.0.

1. `npm ci`
2. Copier `.env.example` en `.env` et renseigner `BD_UTILISATEUR` et `BD_MOT_DE_PASSE`.
3. `npm run build`, puis `npm run db:migrate` et `npm run db:seed` sur une base vide, créée en `utf8mb4_unicode_ci`. Si la journalisation binaire de MySQL est active, le compte des migrations doit avoir le droit `SUPER`, ou le serveur l'option `log_bin_trust_function_creators`, pour créer les déclencheurs.
4. `npm run dev` : API sur `http://localhost:4000`, Swagger UI sur `/api/docs`.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Démarre l'API et la relance à chaque modification |
| `npm run build`, `npm start` | Compile dans `dist/`, puis démarre la version compilée |
| `npm run lint`, `npm run typecheck` | Contrôle le style et les types |
| `npm test` | Tous les tests ; `test:unitaires` ne demande pas de base de données |
| `npm run docs:check` | Vérifie que chaque route est documentée, et inversement |
| `npm run db:migrate`, `npm run db:seed` | Applique les migrations et les données de référence compilées (après `npm run build`) |
| `npm run db:migrate:undo`, `npm run db:seed:undo:all` | Annule (refusé en production pour le schéma initial et les données de référence) |

## Tests d'intégration

Ils lisent `.env.test` ou les variables d'environnement. `BD_NOM` doit contenir « test » : les bases `<BD_NOM>_migree` et `<BD_NOM>_reference` sont supprimées et recréées à chaque lancement, et le compte MySQL doit pouvoir créer des bases. Ils comparent le résultat des migrations au schéma de référence `docs/base-de-donnees/congo-exchange-base-de-donnees.sql`.

## Ajouter un module

Créer `src/modules/<nom>/` (`*.routes.ts`, `*.schema.ts`, `*.docs.ts`), puis déclarer son routeur dans `src/modules/index.ts` et sa documentation dans `src/documentation/openapi.ts`.

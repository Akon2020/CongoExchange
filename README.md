# Congo Exchange

Plateforme africaine d'achat et de vente de cryptomonnaies payées par Mobile Money, opérée par Fold Company SARL (République démocratique du Congo) et ouverte dans 17 pays.

Le dépôt réunit trois applications indépendantes et leur documentation :

| Dossier | Application | Stack |
| --- | --- | --- |
| `apps/api` | API, seule à accéder à la base de données | Node.js, Express, TypeScript, Sequelize, MySQL, Swagger UI |
| `apps/web` | Site public, espace client et back-office | Next.js, React, TypeScript |
| `apps/mobile` | Application client Android et iOS | React Native, Expo, TypeScript |
| `docs` | Maquettes, design system, base de données, références | |

État : conception terminée (maquettes, design system, base de données). Le développement des trois applications n'a pas encore commencé.

Documents de référence :

- `CLAUDE.md` : référence technique, règles de travail et feuille de route.
- `walkthrough.md` : état réel du projet et journal de progression.
- `docs/README.md` : organisation de la documentation et des maquettes.

Branches : le développement se fait sur `develop`. La branche `main` est réservée aux versions stables, fusionnées par le propriétaire du dépôt.

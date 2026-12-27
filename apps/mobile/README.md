# apps/mobile

Application mobile client de Congo Exchange, pour Android et iOS.

État : socle technique en place (phase 1.3). La navigation, les thèmes, les langues et les composants de base existent ; les écrans métier ne sont pas développés. Les conventions et la feuille de route sont dans `CLAUDE.md`, à la racine du dépôt.

Cette application est indépendante : elle ne communique avec les données qu'à travers l'API documentée, et n'importe aucun fichier de `apps/api` ou `apps/web`.

## Démarrer

Prérequis : Node.js 24 (version de la CI et d'EAS).

1. `npm ci`
2. Copier `.env.example` en `.env.local`. Sur un téléphone, remplacer `localhost` par l'adresse du PC sur le réseau local.
3. `npm start`, puis ouvrir l'application sur un émulateur, un simulateur ou un téléphone.

La galerie des composants s'ouvre à l'adresse `/composants`, en développement seulement.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm start` | Serveur de développement |
| `npm run web` | Affiche l'interface dans un navigateur, pour un contrôle visuel sans émulateur |
| `npm run lint`, `npm run typecheck` | Contrôle le style et les types |
| `npm test` | Tokens à jour, puis tests |
| `npm run bundle` | Compile le JavaScript d'Android et d'iOS dans `dist/`, sans construire d'application |
| `npm run tokens` | Régénère `src/theme/tokens.ts` depuis `docs/design/02-design-system/tokens/theme.ts` |
| `npm run api:types` | Régénère les types du contrat, API démarrée sur le port 4000 |

## Points à connaître

- `EXPO_PUBLIC_ENVIRONNEMENT` choisit le nom et l'identifiant de l'application (`app.config.ts`). Les profils `development`, `preview` et `production` de `eas.json` le définissent.
- Les variables `EXPO_PUBLIC_*` sont lisibles dans l'application publiée : ne jamais y mettre de secret.
- Les icônes s'importent depuis `src/components/ui/icones.ts`, qui évite d'embarquer toute la bibliothèque.
- Sans réseau, une opération échoue tout de suite. Elle n'est jamais mise en attente ni renvoyée automatiquement.
- Les dossiers `android/` et `ios/` sont générés et non versionnés.

# apps/web

Application web de Congo Exchange : site public, espace client et back-office (`/admin`).

État : socle technique en place (phase 1.2). Les gabarits et les composants de base existent ; les écrans métier ne sont pas développés. Les conventions et la feuille de route sont dans `CLAUDE.md`, à la racine du dépôt.

Cette application est indépendante : elle ne communique avec les données qu'à travers l'API documentée, et n'importe aucun fichier de `apps/api` ou `apps/mobile`.

## Démarrer

Prérequis : Node.js 22.22.2 ou 24.15 au minimum (exigence des outils de test ; l'application elle-même accepte 22.13).

1. `npm ci`
2. Copier `.env.example` en `.env.local`.
3. `npm run dev` : site sur `http://localhost:3000`, espace client sur `/tableau-de-bord`, back-office sur `/admin`, galerie des composants sur `/composants`.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build`, `npm start` | Construit la version autonome (`.next/standalone`), puis la démarre |
| `npm run lint`, `npm run typecheck` | Contrôle le style et les types |
| `npm test` | Tokens à jour, puis tests unitaires |
| `npm run test:parcours` | Parcours et accessibilité sur 390, 768 et 1440 px, en clair et en sombre |
| `npm run tokens` | Régénère `src/styles/tokens.css` depuis `docs/design/02-design-system/tokens/tokens.json` |
| `npm run api:types` | Régénère les types du contrat, API démarrée sur le port 4000 |

Les parcours s'exécutent sur le dernier build, fait avec `GALERIE_COMPOSANTS=true`. Au premier usage : `npx playwright install chromium-headless-shell`.

## Points à connaître

- Le français n'a pas de préfixe dans l'adresse (`/tarifs`), l'anglais utilise `/en` (`/en/tarifs`). Les liens internes passent par `@/i18n/navigation`.
- Les couleurs, tailles de texte, rayons et ombres viennent uniquement des tokens : les valeurs par défaut de Tailwind sont désactivées. Points de rupture : `tablette:` (768 px) et `bureau:` (1024 px).
- En production, ne pas définir `HOSTNAME=127.0.0.1` : Next.js confond alors son adresse avec `localhost` et les pages françaises redirigent en boucle.
- Les variables `NEXT_PUBLIC_*` sont figées au moment du build.

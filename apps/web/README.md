# apps/web

Application web de Congo Exchange : site public, espace client et back-office (`/admin`).

État : socle technique (phase 1.2) et écrans de la phase 2 en place : comptes clients, sécurité, connexion de l'équipe, équipe et rôles, mon profil, journal d'audit. Ceux de la phase 3 aussi : configuration du back-office, moyens de paiement, version de l'application, bandeaux de maintenance. Puis ceux des phases 4 à 6 : marchés, portefeuille, activité, vérification d'identité, clients, opérations du client et leur traitement par l'équipe (les dépôts attendent la décision D6). Les autres écrans ne sont pas développés : leurs liens mènent à la page 404. Les conventions et la feuille de route sont dans `CLAUDE.md`, à la racine du dépôt.

Cette application est indépendante : elle ne communique avec les données qu'à travers l'API documentée, et n'importe aucun fichier de `apps/api` ou `apps/mobile`.

## Démarrer

Prérequis : Node.js 22.22.2 ou 24.15 au minimum (exigence des outils de test ; l'application elle-même accepte 22.13).

1. `npm ci`
2. Copier `.env.example` en `.env.local`, puis démarrer l'API (voir son README) : elle doit autoriser l'adresse du site (`CORS_ORIGINES`).
3. `npm run dev` : site sur `http://localhost:3000`, espace client sur `/tableau-de-bord`, back-office sur `/admin`, galerie des composants sur `/composants`.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build`, `npm start` | Construit la version autonome (`.next/standalone`), puis la démarre |
| `npm run lint`, `npm run typecheck` | Contrôle le style et les types |
| `npm test` | Tokens à jour, puis tests unitaires |
| `npm run test:parcours` | Parcours et accessibilité sur 390, 768 et 1440 px, en clair et en sombre |
| `npm run test:bout-en-bout` | Parcours complets contre une véritable API et sa base (voir plus bas) |
| `npm run tokens` | Régénère `src/styles/tokens.css` depuis `docs/design/02-design-system/tokens/tokens.json` |
| `npm run api:types` | Régénère les types du contrat, API démarrée sur le port 4000 |

Les parcours s'exécutent sur le dernier build, fait avec `GALERIE_COMPOSANTS=true`. Au premier usage : `npx playwright install chromium-headless-shell`. Si le port 3100 est déjà pris par un autre projet, en choisir un autre avec `PORT_PARCOURS`.

`test:parcours` simule l'API selon le contrat (`tests/parcours/apiSimulee.ts`). `test:bout-en-bout` utilise la véritable API, avec une base réservée à cet usage et sans membre d'équipe :

1. Démarrer l'API sur cette base, avec `CORS_ORIGINES` et `URL_WEB` à `http://localhost:3100`, des limites de requêtes élevées et sans `SMTP_HOTE` (les codes sont lus dans `apps/api/tmp/courriels`).
2. Construire le site avec `NEXT_PUBLIC_API_URL` à l'adresse de cette API.
3. Créer le premier Super administrateur (`npm run equipe:creer-super-admin` dans `apps/api`) et placer le lien affiché dans `LIEN_SUPER_ADMIN`.
4. Charger `tests/bout-en-bout/operations.sql` dans cette base juste avant de lancer les tests : les cours qu'il contient expirent après 15 minutes.
5. Lancer `npm run test:bout-en-bout`. Les opérations se servent du Super administrateur créé par les tests de l'équipe : les lancer sur la même base.

## Points à connaître

- Le français n'a pas de préfixe dans l'adresse (`/tarifs`), l'anglais utilise `/en` (`/en/tarifs`). Les liens internes passent par `@/i18n/navigation`.
- Les couleurs, tailles de texte, rayons et ombres viennent uniquement des tokens : les valeurs par défaut de Tailwind sont désactivées. Points de rupture : `tablette:` (768 px) et `bureau:` (1024 px).
- En production, ne pas définir `HOSTNAME=127.0.0.1` : Next.js confond alors son adresse avec `localhost` et les pages françaises redirigent en boucle.
- Le navigateur appelle l'API directement. Les jetons sont dans des cookies `httpOnly` posés par l'API : en production, le site et l'API partagent leur domaine parent (`COOKIES_DOMAINE`).
- `src/proxy.ts` renvoie à la connexion si le cookie de session manque : c'est un confort, l'API seule autorise.
- Les données de session se lisent avec les hooks de `src/hooks/useDonnees.ts`, sans actualisation périodique : une requête compte comme une activité et prolongerait la session.
- Les variables `NEXT_PUBLIC_*` sont figées au moment du build.

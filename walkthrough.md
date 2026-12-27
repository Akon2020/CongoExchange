# walkthrough.md : suivi du projet Congo Exchange

Journal de progression et guide de suivi. Il décrit l'état réel du dépôt : une fonctionnalité n'y figure comme terminée que si elle est implémentée et vérifiée. Il est mis à jour à chaque intervention significative.

Dernière mise à jour : 27 décembre 2026

---

## A. État actuel du projet

### Réalisé

Conception (livrables documentaires, aucun code) :

| Livrable | Contenu | Emplacement |
| --- | --- | --- |
| Audit du site actuel | 69 captures classées en 16 dossiers, données personnelles floutées, rapport d'audit UI/UX | `docs/references/audit-site-actuel` (hors Git) |
| Identité visuelle v1.0 | Palette, typographie, logo et symbole simplifié, fondations, composants de base | `docs/design/00-branding` |
| Design system | Composants et états, interactions, architecture et règles ; tokens `tokens.json` et `theme.ts` | `docs/design/02-design-system` |
| Maquettes mobiles | 107 écrans Android, clair et sombre, avec index et planches de contrôle | `docs/design/03-ecrans-mobile` |
| Maquettes web | 116 écrans (11 publics, 49 clients, 56 back-office), formats 1440, 768 et 390, clair et sombre | `docs/design/04-ecrans-web` |
| Base de données v1.0 | 82 tables, 150 clés étrangères, 6 déclencheurs, 2 vues, données de référence ; documentation Word de 63 pages | `docs/base-de-donnees` |
| Référence technique | `CLAUDE.md` : architecture, conventions, feuille de route | racine |

### Éléments techniques configurés

- Dépôt Git initialisé, branche `develop`, distant `https://github.com/Akon2020/CongoExchange.git`.
- `.gitignore` (dépendances, builds, secrets, maquettes PNG, références), `.gitattributes` (fins de ligne LF), `.editorconfig`.
- Dossiers `apps/api`, `apps/web`, `apps/mobile` créés, chacun avec un README ; aucune application initialisée.

### Réorganisé le 27 décembre 2026

| Avant | Après |
| --- | --- |
| `congo-exchange-redesign/00-branding`, `02-design-system` | `docs/design/00-branding`, `docs/design/02-design-system` |
| `congo-exchange-redesign/03-ecrans` | `docs/design/03-ecrans-mobile` |
| `congo-exchange-redesign/04-web` | `docs/design/04-ecrans-web` |
| `congo-exchange-redesign/05-base-de-donnees` | `docs/base-de-donnees` |
| `congo-exchange-redesign/INDEX.md`, `_archives` | `docs/design/INDEX.md`, `docs/design/_archives` |
| Dossier d'aperçus initiaux à la racine | `docs/design/_archives/apercus-initiaux` |
| `congo-exchange-audit` | `docs/references/audit-site-actuel` |
| `inspi.jpeg`, `video_inspi.mp4`, `logo.jpeg` | `docs/references/inspiration/`, `docs/references/logo-original.jpeg` |
| `congo-exchange-mobile/CLAUDE.md` (ancienne version mobile seule) | Supprimé, remplacé par `CLAUDE.md` à la racine |
| `livraison-web.zip`, `_livraison-web/`, `congo-exchange-redesign-v1.zip` (copies déjà extraites) | Supprimés |

Les chemins cités dans `docs/design/INDEX.md`, `docs/design/04-ecrans-web/INDEX.md` et `CLAUDE.md` ont été mis à jour.

### Corrigé

- Tableau des paramètres (`CLAUDE.md`) et annexe A du document de la base : le point était remplacé par une virgule dans les adresses, les numéros de version et les textes (« support@congo-exchange,com », « 1,0,0 »). Seuls les nombres utilisent désormais la virgule décimale.

### Problèmes encore présents

- Clés de statut des tokens en anglais, différentes des valeurs de la base (décision D10).
- Tokens absents pour le web (Tailwind et variables CSS).
- Maquettes au format Android uniquement ; adaptations iOS à définir (D9).
- Décisions D1 à D13 de `CLAUDE.md` (annexe A) en attente, dont la visibilité du dépôt GitHub (D13).
- Les PNG des maquettes ne sont pas dans Git : un espace de partage pour l'équipe reste à choisir.

---

## B. Travail en cours

Aucun développement en cours. La phase 0 (décisions et préparation) est ouverte : elle attend les validations de l'annexe A de `CLAUDE.md`.

---

## C. Prochaines étapes

### Phase 0 : décisions et préparation

| Tâche | Prérequis | Résultat attendu |
| --- | --- | --- |
| Valider les décisions D1 à D13 | Retour du propriétaire, informations de l'hébergeur | Décisions inscrites dans l'annexe B de `CLAUDE.md` |
| Vérifier l'hébergement cPanel | Accès cPanel | Fiche : version Node.js, SSH, cron, mémoire, AutoSSL, sauvegardes |
| Aligner les statuts des tokens sur la base | D10 | `tokens.json` et `theme.ts` cohérents avec `operations.statut` |
| Produire les tokens web | D8 | `tokens.css` et configuration Tailwind relus |
| Exporter les icônes et l'écran de démarrage | Identité v1.0 | Icônes Android et iOS, favicon, image de partage |

### Phase 1 : socles techniques (ensuite)

API, web et mobile initialisés selon `CLAUDE.md` section 20, avec CI, lint, types, tests et builds qui passent, et une première migration identique au SQL de référence.

---

## D. Historique de progression

| Date | Évolution |
| --- | --- |
| 18/12/2026 | Exploration du site actuel sur mobile, 69 captures, rapport d'audit UI/UX. |
| 18/12/2026 | Identité visuelle v1.0 validée, design system et tokens. |
| 18/12/2026 | 98 écrans mobiles en clair et en sombre. |
| 18/12/2026 | Premier CLAUDE.md (application mobile seule). |
| 18/12/2026 | Maquettes web : landing, espace client, back-office, 3 formats. |
| 18/12/2026 | Écrans web complémentaires, configuration complète du back-office, supervision ; CLAUDE.md unique pour les trois applications. |
| 18/12/2026 | Litiges, rapprochement, comptes de l'équipe, données personnelles ; 9 écrans mobiles ajoutés (107 au total). |
| 26/12/2026 | Base de données MySQL v1.0 testée sur MySQL 8.0 et sa documentation Word. |
| 27/12/2026 | Audit du dossier, réorganisation de la racine (`apps/`, `docs/`), suppression des archives en double, initialisation du dépôt Git sur `develop`, réécriture de `CLAUDE.md` en référence technique et plan directeur, création de ce document. |

# CLAUDE.md : Congo Exchange

Document de référence technique et plan directeur du projet Congo Exchange. Il s'applique aux trois applications du dépôt (`apps/api`, `apps/web`, `apps/mobile`) et doit être lu avant toute intervention. Il évolue avec le projet : chaque décision est reportée dans l'annexe B, « Journal des décisions », et chaque intervention significative dans `walkthrough.md`.

Dernière mise à jour : 2 janvier 2027 · Design v1.0 · Base de données v1.0

---

## Règles impératives

Ces règles s'appliquent à chaque tâche, dans les trois applications, sans exception.

### Identité neutre du projet

- Aucune mention de Claude, d'Anthropic, d'un assistant ou de l'identité d'un agent dans le code, les noms de fichiers et de dossiers, les commentaires, les noms de variables et de fonctions, les messages de commit, les branches, la documentation (y compris Swagger), les messages d'erreur, les métadonnées des applications et les contenus visibles par les utilisateurs. Seul le nom de ce fichier, exigé par l'outillage, fait exception.
- Pas de ligne « Co-Authored-By », pas de signature générée, pas de lien vers un outil d'assistance.
- Pas de tirets cadratins dans les textes, commentaires, documents et contenus. Utiliser la virgule, les deux-points ou les parenthèses.
- Pas de caractères spéciaux inutiles ni d'emojis dans le code, les commentaires et les commits.

### Git

- Développer uniquement sur `develop`. Ne jamais modifier `main`, ne jamais fusionner vers `main` : le propriétaire fusionne et publie lui-même.
- Avant toute intervention : vérifier la branche active (`git branch --show-current`), l'état du working tree (`git status`), identifier les modifications déjà présentes et préserver celles qui ne viennent pas de l'intervention en cours.
- Auteur unique des commits :
  ```bash
  git config user.name "Akon2020"
  git config user.email "akonkwaushindi@gmail.com"
  ```
- Ne jamais versionner de secret : fichiers `.env`, mots de passe, clés API, certificats, clés de signature mobile.

### Qualité

- Ne jamais désactiver un test, une règle ESLint, une vérification TypeScript ou une étape de CI pour faire passer le pipeline. Corriger la cause.
- Pas de `@ts-ignore`, `eslint-disable` ni `any` sans justification écrite et validée.
- Avant chaque commit, dans l'application modifiée : `npm run lint`, `npm run typecheck`, `npm test` (et `npm run build` quand il existe) doivent passer.
- Ne jamais déclarer une vérification réussie sans avoir exécuté la commande. Ne jamais présenter une fonctionnalité comme terminée si elle n'est pas implémentée et vérifiée.
- Ne jamais inventer une règle métier, un frais, un taux ou un texte légal. Une valeur inconnue devient un paramètre (section 8.6) avec une valeur par défaut signalée dans l'annexe A.

---

## 1. Présentation générale du projet

Congo Exchange (congo-exchange.com) est une plateforme africaine d'achat et de vente de cryptomonnaies payées par Mobile Money. Elle est opérée par Fold Company SARL (République démocratique du Congo) et ouverte dans 17 pays.

Le projet est une refonte complète de l'application existante. Il remplace le site actuel par trois applications neuves : une API, une application web (site public, espace client, back-office) et une application mobile Android et iOS.

Les opérations sont en partie manuelles : le client paie par Mobile Money ou envoie ses cryptos, déclare sa transaction, puis l'équipe vérifie et finalise depuis le back-office. L'interface rend chaque étape, chaque frais et chaque statut parfaitement compréhensibles.

Publics : des débutants qui achètent leurs premiers USDT, des habitués qui vendent régulièrement, et l'équipe interne (validation, support, finance, conformité, marketing, technique).

---

## 2. Objectifs et périmètre fonctionnel

### 2.1 Objectifs

- Rendre l'achat et la vente de cryptos par Mobile Money simples, transparents et rassurants.
- Donner à l'équipe un back-office complet, avec des règles métier entièrement réglables sans toucher au code.
- Garantir la traçabilité : registre comptable en partie double, journal d'audit inviolable, règle des quatre yeux.
- Servir les 17 pays avec leurs devises et opérateurs Mobile Money.

### 2.2 Périmètre client (web et mobile)

| Domaine | Fonctionnalités |
| --- | --- |
| Compte | Inscription, vérification de l'email, connexion, mot de passe oublié, sessions et appareils, validation en deux étapes, codes de secours, déconnexion automatique |
| Marchés | Cours en direct, favoris, détail d'une crypto avec graphique |
| Échanger | Acheter (paiement Mobile Money), vendre (envoi de cryptos, paiement Mobile Money), convertir, envoyer à un client |
| Portefeuille | Soldes, dépôt (adresse personnelle, QR code), retrait (code, double validation), activité, détail d'opération, reçu |
| Identité | Vérification KYC (document et selfie), niveaux et plafonds |
| Profil | Informations, comptes Mobile Money, sécurité, préférences, notifications, données et compte (export, suppression), documents légaux |
| Parrainage | Lien et code, filleuls, gains, retrait des gains |
| Assistance | Questions fréquentes, tickets, WhatsApp |
| Site public | Accueil, tarifs, pays et opérateurs, à propos, contact, partenariat, pages légales, consentement cookies |
| États système | Maintenance, mise à jour obligatoire ou facultative, hors connexion, session expirée, erreurs |

### 2.3 Périmètre back-office (web, `/admin`)

Pilotage, opérations (file de validation, achats, ventes, dépôts, retraits, envois, litiges et remboursements), clients (fiche, KYC, support), finance (moyens de paiement, rapprochement, rapports), croissance (parrainage, annonces, contenus), configuration (taux et frais, règles et limites, pays et opérateurs, cryptos et réseaux, paramètres généraux, modèles de messages, modifications et historique), supervision (santé, métriques, journaux, traces, erreurs, alertes et incidents, tâches et files, sécurité, analytique, versions), administration (équipe et rôles, journal d'audit, mon profil).

### 2.4 Hors périmètre actuel

- Paiement Mobile Money automatique par API d'opérateur (les paiements restent vérifiés par l'équipe).
- Échange entre clients (carnet d'ordres), trading à effet de levier, cartes bancaires.
- Application mobile pour l'équipe (le back-office est web, responsive).

---

## 3. Architecture globale

```text
  Navigateur (site, espace client, back-office)         Application mobile (Android, iOS)
                 |  HTTPS, cookies httpOnly                       |  HTTPS, jeton Bearer
                 v                                                v
        apps/web (Next.js, rendu serveur)  ----HTTPS---->  apps/api (Express, /v1)
                                                                  |
                       +------------------+-------------------+---+---------------+
                       |                  |                   |                   |
                    MySQL 8      Stockage des fichiers   Tâches planifiées   Services externes
                 (congoExchange)  (KYC, preuves, exports)   et file de tâches  (cours crypto, réseau Tron,
                                                                                email, SMS, Expo Push)
```

- L'API est le seul point d'accès aux données et aux règles métier. Le web et le mobile ne se connectent jamais à MySQL.
- Le web appelle l'API depuis le serveur Next.js (Server Components, actions) ou depuis le navigateur ; dans les deux cas, l'API applique les permissions.
- Les règles métier sont des paramètres lus par l'API (section 8.6) et exposés au web et au mobile par `GET /v1/config/public`.
- Domaines proposés (à valider, annexe A) : `congo-exchange.com` pour le web, `api.congo-exchange.com` pour l'API, et des sous-domaines de préproduction.

---

## 4. Organisation des trois applications

| Application | Responsabilités | Ne fait jamais |
| --- | --- | --- |
| `apps/api` | Données, règles métier, calculs de frais et de montants, machine à états des opérations, registre, permissions, audit, notifications, tâches planifiées, documentation OpenAPI | Rendre des pages, stocker un état d'interface |
| `apps/web` | Site public (SEO), espace client responsive, back-office responsive, gestion de session par cookies, affichage des permissions | Calculer un frais ou un solde, accéder à MySQL, décider d'une autorisation |
| `apps/mobile` | Application client native (Android, iOS), stockage sécurisé des jetons, notifications push, caméra KYC, gestion hors connexion | Contenir le back-office, calculer un frais ou un solde, embarquer un secret |

### Indépendance stricte

- Chaque application a son `package.json`, son `package-lock.json`, ses dépendances, ses scripts, son `tsconfig.json`, ses variables d'environnement, ses outils, sa CI et son déploiement.
- Aucun dossier partagé entre `apps/api`, `apps/web` et `apps/mobile`, aucun workspace npm, aucun import de fichier d'une application vers une autre.
- Le contrat entre applications est la spécification OpenAPI publiée par l'API (`/api/openapi.json`). Le web et le mobile génèrent leurs types localement depuis ce contrat (`npm run api:types`) et définissent leurs propres validations de formulaire.
- Les tokens de design ont une source documentaire unique (`docs/design/02-design-system/tokens/tokens.json`) ; chaque application en garde sa propre copie générée (`npm run tokens`), sans import entre dossiers.

---

## 5. Stack technique

### 5.1 API (`apps/api`)

| Domaine | Choix |
| --- | --- |
| Exécution | Node.js LTS (version alignée sur celle disponible sur cPanel), TypeScript `strict: true` |
| Serveur | Express |
| Base de données | MySQL 8, InnoDB, `utf8mb4`, fuseau UTC |
| ORM | Sequelize, modèles typés ; sequelize-cli pour migrations et seeders |
| Validation | zod (corps, paramètres, requêtes, variables d'environnement) |
| Documentation | OpenAPI 3.1, swagger-ui-express sur `/api/docs` |
| Authentification | Jetons d'accès courts, jetons de rafraîchissement hachés en rotation, TOTP, argon2id |
| Sécurité HTTP | helmet, cors (liste blanche), express-rate-limit |
| Journaux | pino (JSON), données personnelles masquées |
| Supervision | OpenTelemetry et métriques (outil cible à valider, annexe A) |
| Calcul monétaire | decimal.js, jamais de nombre flottant |
| Tests | Jest, Supertest, base MySQL de test |

### 5.2 Web (`apps/web`)

| Domaine | Choix |
| --- | --- |
| Framework | Next.js (App Router), React, TypeScript `strict: true`, sortie `standalone` |
| Styles | Tailwind CSS alimenté par les tokens en variables CSS |
| Thèmes | next-themes (Système, Clair, Sombre) |
| Données | Server Components par défaut, @tanstack/react-query côté client |
| Formulaires | react-hook-form et zod |
| Internationalisation | next-intl (français par défaut, anglais) |
| Icônes | @phosphor-icons/react |
| Police | Figtree via `next/font` |
| Graphiques | Recharts |
| Tests | Vitest, Testing Library, Playwright |

### 5.3 Mobile (`apps/mobile`)

| Domaine | Choix |
| --- | --- |
| Framework | Expo (dernier SDK stable), React Native, TypeScript `strict: true` |
| Navigation | expo-router |
| Build et publication | EAS Build, EAS Submit, mises à jour EAS Update ; génération native (dossiers `android/` et `ios/` non versionnés) |
| Animations | react-native-reanimated, react-native-gesture-handler |
| Feuilles du bas | @gorhom/bottom-sheet |
| Icônes | phosphor-react-native |
| Police | @expo-google-fonts/figtree |
| Données | @tanstack/react-query, persistance hors connexion |
| État local | zustand |
| Formulaires | react-hook-form et zod |
| Stockage sécurisé | expo-secure-store |
| Réseau | @react-native-community/netinfo |
| Internationalisation | i18next, react-i18next |
| Natif | expo-camera, expo-image-picker, expo-image-manipulator et expo-file-system (KYC), expo-notifications, expo-haptics, expo-local-authentication (biométrie) |
| QR codes | react-native-qrcode-svg |
| Tests | jest-expo, @testing-library/react-native, Maestro pour les parcours |

---

## 6. Structure des dossiers

### 6.1 Dépôt

```text
CongoExchange/
  apps/
    api/                 API (socle en place)
    web/                 Application web (socle en place)
    mobile/              Application mobile (socle en place)
  docs/
    README.md            Organisation de la documentation
    design/              Branding, design system, maquettes (PNG hors Git), index
    base-de-donnees/     Schéma MySQL de référence et sa documentation Word
    references/          Captures du site actuel, inspirations (hors Git)
  CLAUDE.md              Ce document
  walkthrough.md         État du projet et journal de progression
  README.md              Présentation du dépôt
  .gitignore  .gitattributes  .editorconfig
```

Dossiers créés au moment où ils servent : `scripts/` (automatisation du dépôt, par exemple contrôle des tirets et des mentions interdites), `infrastructure/` (modèles de configuration cPanel, `.htaccess`, scripts de déploiement, sauvegardes), `.github/workflows/` (une CI par application, déclenchée par chemin).

### 6.2 API

```text
apps/api/
  src/
    app.ts  server.ts            server.ts sert de point d'entrée Passenger
    config/                      env.ts (zod), constantes techniques
    db/
      models/                    un modèle Sequelize par table
      migrations/                migrations réversibles, la première reproduit le schéma de référence
      seeders/                   données de référence (pays, cryptos, rôles, permissions, paramètres)
    modules/
      auth/ utilisateurs/ equipe/ kyc/ operations/ registre/ portefeuille/ cours/
      parrainage/ litiges/ rapprochement/ support/ notifications/ contenus/ taches/
      configuration/ audit/ supervision/ donnees/
        *.routes.ts *.controller.ts *.service.ts *.schema.ts *.docs.ts *.test.ts
    middlewares/                 requeteId, authentification, permissions, limitation, idempotence, erreurs
    jobs/                        tâches planifiées, lancées par cron
    lib/                         argent.ts, journal.ts, erreurs.ts, chiffrement.ts, file.ts
  tests/                         tests d'intégration
  .env.example  package.json  tsconfig.json  .sequelizerc
```

Les contrôleurs valident, appellent un service et formatent la réponse. Les services portent la logique métier et ne connaissent pas Express.

### 6.3 Web

```text
apps/web/
  src/
    app/[locale]/      français sans préfixe, anglais sous /en
      (public)/        accueil, tarifs, pays, a-propos, contact, partenaire, legal/[slug]
      (auth)/          connexion et inscription (codes compris), mot-de-passe-oublie, reinitialisation
      (client)/        tableau-de-bord, marches, acheter, vendre, convertir, envoyer, portefeuille,
                       activite, deposer, retirer, parrainage, notifications, assistance, profil/...
      admin/           back-office : (acces)/ pour la connexion, la 2FA et l'invitation, puis (espace)/
                       avec les sections de la section 2.3
      composants/      galerie interne des composants, absente en production
    components/
      ui/              composants génériques issus du design system
      marque/ commun/  logo, éléments partagés entre les espaces
      public/ client/ admin/   composants métier
      auth/ securite/ session/ equipe/ audit/ configuration/
    hooks/  i18n/  config/  lib/api/ (types générés)  lib/auth/  lib/format/  lib/permissions/  styles/tokens.css
    messages/          fr.json, en.json
    proxy.ts           langue selon l'adresse
  tests/               unitaires (Vitest), parcours (Playwright)
  public/  .env.example  next.config.ts  package.json  tsconfig.json
```

### 6.4 Mobile

```text
apps/mobile/
  app/
    (auth)/          présentation, connexion, inscription, code, mot de passe
    (tabs)/          accueil (index), marches, portefeuille, profil
    echanger/        achat, vente, conversion, envoi, dépôt, retrait (plein écran)
    portefeuille/    activité, détail, dépôt, retrait, actif
    profil/          sécurité, identité, parrainage, aide, données et compte, légal
    composants.tsx   galerie interne, inaccessible en production
  src/
    theme/  components/ui/  components/metier/  config/  features/  services/api/  hooks/  i18n/  utils/
  tests/  scripts/  assets/  app.config.ts  eas.json  .env.example  package.json  tsconfig.json
```

---

## 7. Conventions de développement

### 7.1 L'interface avant le code

- Aucune fonctionnalité n'est codée sans maquette validée. Les maquettes (section 7.4) sont la référence : on les reproduit fidèlement, dans les deux thèmes et sur tous les formats.
- Une fonctionnalité sans maquette : s'arrêter et le signaler. Un écart nécessaire avec une maquette : le signaler avant de coder.
- Les maquettes sont une base de travail à exploiter, pas à remplacer. Pas de nouveau design system sans justification validée.

### 7.2 Tout est configurable depuis le back-office

- Aucune règle métier dans le code : frais, minimums, plafonds, délais, seuils, pays, opérateurs, cryptos, réseaux, textes, horaires, versions minimales sont des données (section 8.6).
- Ordre pour une nouvelle règle : écran d'administration maquetté, paramètre créé (migration et seeder), puis code qui le lit.
- Modifications sensibles soumises à la règle des quatre yeux, versionnées, restaurables, auditées. Jamais d'effet rétroactif : une opération garde les frais et le cours de sa création.

### 7.3 Identité visuelle et design system

Sources : `docs/design/00-branding/` (planches 01 à 05, symbole simplifié SVG), `docs/design/02-design-system/` (planches 06 à 08), `docs/design/02-design-system/tokens/tokens.json` et `theme.ts`.

| Élément | Règle |
| --- | --- |
| Couleur principale | Jaune Kivu `#FFC700` (pressé `#E6B000`, doux `#FFF4C2`), réservé aux actions principales ; un seul bouton principal par écran |
| Couleur de marque | Nuit Congo `#0E1B3D` (profond `#070D1D`), pour la marque, la carte de solde, la barre latérale du back-office |
| Vague tricolore | Jaune `#F7C600`, rouge `#C8102E`, bleu `#1E6FD9` ; motif de marque, jamais en fond de texte |
| Thème clair | Fond `#F4F6FA`, surface `#FFFFFF`, texte `#0E1B3D`, `#4E5B78`, `#646E88` |
| Sémantique (clair) | Succès `#087A45`, danger `#C9353B`, alerte `#A35A00`, information `#1A5FCC` ; vert et rouge réservés au sens des montants et aux statuts |
| Thème sombre | Fond `#070D1D`, surface `#0F1830`, valeurs complètes dans `tokens.json` |
| Typographie | Figtree, 11 styles (display 40/44 à overline 11/14), chiffres tabulaires pour les montants |
| Espacements | Grille de 4 px (4, 8, 12, 16, 20, 24, 32, 40, 48), marge d'écran 20 |
| Rayons | 6, 10, 14, 20, 28 et cercle |
| Tailles | Bouton 54, champ 56, ligne de liste 64, zone tactile 48 minimum, barre de navigation 72 |
| Mouvement | 120, 200, 280 ms ; pression à 0,97 ; réduction des animations respectée |
| Icônes | Phosphor : `regular` par défaut, `fill` pour l'élément actif et les statuts |
| Logo | Symbole simplifié (cercle or, vague tricolore) ; ne pas le déformer, ne pas le recolorer, garder une marge égale à un quart de sa taille |
| Accessibilité | Contraste AA (4,5:1) dans les deux thèmes, statuts toujours avec icône et texte |

Responsive web (points de rupture 768 et 1024 px) : moins de 768 px, barre du bas identique au mobile (client) et menu à ouvrir (back-office), tableaux remplacés par des listes de cartes ; de 768 à 1023 px, barre latérale réduite aux icônes ; 1024 px et plus, barre latérale complète, formulaire et récapitulatif côte à côte.

Mobile : barre du bas flottante (Accueil, Marchés, action centrale « Échanger », Portefeuille, Profil) ; « Échanger » ouvre une feuille de 6 actions ; parcours financiers en plein écran avec indicateur d'étapes. Sur iOS, respecter les zones sûres, le geste de retour et les feuilles natives, sans changer l'identité visuelle.

Format des nombres : espace fine pour les milliers, virgule décimale, symbole après le montant (`44 822,00 $`, `240 000 FC`) ; 2 décimales pour les monnaies fiat, jusqu'à 6 pour une crypto ; codes lisibles (`USDT · TRC20`). Une seule fonction de formatage par application, testée.

### 7.4 Maquettes de référence

| Application | Dossier | Contenu |
| --- | --- | --- |
| Mobile | `docs/design/03-ecrans-mobile/{clair,sombre}/` | 107 écrans Android, index `docs/design/INDEX.md` |
| Web public | `docs/design/04-ecrans-web/{clair,sombre}/{bureau,tablette,mobile}/01-landing/` | 11 écrans |
| Web client | `.../02-clients/` | 49 écrans |
| Back-office | `.../03-backoffice/` | 56 écrans, index `docs/design/04-ecrans-web/INDEX.md` |

Les PNG ne sont pas dans Git (voir `docs/README.md`) ; les planches de contrôle `_planches-contact` le sont.

### 7.5 États obligatoires

Chaque écran qui charge des données prévoit : normal, chargement (squelette), vide (explication et une action), hors connexion (bandeau daté, actions financières désactivées), erreur (cause en clair, ce qui n'a pas été débité, Réessayer), succès (après confirmation serveur seulement), en attente (statut, étape suivante, délai), désactivé (raison affichée), lecture seule (back-office).

### 7.6 Textes et langues

Français par défaut, anglais disponible. Aucun texte en dur dans les composants. Côté client, on dit « Frais », jamais « Profit ». Les contenus légaux et éditoriaux viennent de l'API (module contenus).

---

## 8. Architecture de la base de données

### 8.1 Référence

- Schéma : `docs/base-de-donnees/congo-exchange-base-de-donnees.sql` (MySQL 8, InnoDB, `utf8mb4_unicode_ci`, base `congoExchange`).
- Description table par table : `docs/base-de-donnees/congo-exchange-base-de-donnees.docx`.
- Contenu : 83 tables, 17 domaines, 802 colonnes, 153 clés étrangères, 6 déclencheurs d'ajout seul, 2 vues, données de référence.
- La première migration Sequelize doit reproduire exactement ce schéma ; les évolutions suivantes passent par des migrations réversibles, et ce document SQL est mis à jour en même temps.

### 8.2 Domaines

| Domaine | Tables principales |
| --- | --- |
| Référentiels | devises, pays, tauxChange, operateursMobileMoney, operateursPays, comptesMarchands |
| Cryptos | cryptomonnaies, reseaux, cryptoReseaux, adressesReserve, coursCrypto |
| Clients et sécurité | utilisateurs, niveauxVerification, comptesMobileMoney, adressesEnregistrees, adressesDepotClients, favoris, appareils, sessions, tentativesConnexion, codesVerification, codesSecours, preferencesNotifications, consentements |
| KYC | fichiers, verificationsIdentite, documentsVerification |
| Opérations | operations, detailsAchats, detailsVentes, detailsConversions, detailsEnvois, detailsDepots, detailsRetraits, etapesOperations, controlesOperations |
| Registre | comptesRegistre, transactionsRegistre, ecrituresRegistre, soldesComptes |
| Parrainage | parrainages |
| Litiges | litiges, piecesLitiges, remboursements, ajustementsSolde |
| Rapprochement | relevesOperateurs, lignesReleves |
| Support | tickets, messagesTickets, piecesJointesTickets, reponsesTypes, demandesContact |
| Notifications | notifications, modelesMessages, envoisMessages, annonces |
| Contenus | pagesContenu, versionsPages, questionsFaq |
| Configuration | parametres, modificationsParametres |
| Équipe | roles, permissions, rolesPermissions, membresEquipe, invitationsEquipe, preferencesNotificationsEquipe, notesInternes |
| Audit | evenementsAudit, verrous |
| Supervision | reglesAlerte, incidents, etapesIncidents, tachesPlanifiees, executionsTaches, groupesErreurs, evenementsSecurite, adressesIpBloquees, versionsApplications, statistiquesJournalieres |
| Données personnelles | exportsDonnees, demandesSuppression, exportsRapports |

### 8.3 Types et argent

- Identifiants `BIGINT UNSIGNED` auto-incrémentés, jamais affichés ; références publiques `VARCHAR(20)` (`CE-48213`, `L-0231`, `T-1042`, `INC-014`).
- Montants crypto `DECIMAL(36,18)`, fiat `DECIMAL(18,2)`, pourcentages `DECIMAL(6,3)`, dates `DATETIME(3)` en UTC.
- Côté API, les montants circulent en chaînes décimales et se calculent avec decimal.js.

### 8.4 Opérations et registre

- Chaque opération a une ligne dans `operations` (référence, statut, montants, frais et cours figés) et une ligne de détail selon son type. `etapesOperations` garde la frise des statuts.
- Statuts (valeurs en base) : `initie`, `enAttentePaiement`, `paiementDeclare`, `enVerification`, `enTraitement`, `termine`, `confirme`, `echoue`, `annule`. Les transitions autorisées sont contrôlées par l'API.
- Les soldes découlent du registre en partie double : une transaction équilibrée regroupe des écritures sur les comptes du registre. `ecrituresRegistre`, `transactionsRegistre` et `evenementsAudit` sont en ajout seul (déclencheurs). `soldesComptes` est une copie tenue à jour dans la même transaction, contrôlée chaque nuit par `vueSoldesRecalcules`.
- Toute opération financière se fait dans une transaction avec verrouillage (`SELECT ... FOR UPDATE`). Les `POST` financiers exigent un en-tête `Idempotency-Key` (unicité `idUtilisateur` et `cleIdempotence`).

### 8.5 Contraintes de sécurité dans la base

Contraintes CHECK : deux validations d'un retrait par deux membres différents ; approbateur différent du demandeur (paramètres, ajustements, remboursements) ; montants d'écriture strictement positifs ; une session, un code ou un code de secours appartient soit à un client, soit à un membre.

### 8.6 Paramètres et valeurs par défaut

Les règles métier sont dans `parametres` (clé, portée globale ou pays, valeur JSON, sensible, public) et leurs changements dans `modificationsParametres`. Le code lit `ConfigService.get('frais.achat.pourcentage', { pays })`, avec un cache invalidé à chaque approbation (30 secondes au plus dans les autres processus de l'API). Les paramètres « publics » sont servis par `GET /v1/config/public`.

Les référentiels (taux, pays, opérateurs, comptes marchands, cryptos, réseaux, adresses de réserve, plafonds) suivent le même chemin : une demande dans `modificationsParametres` (colonnes `entite`, `idEntite`, `nature`), toujours approuvée par une autre personne. Aucune route n'écrit directement dans ces tables. Un nouveau paramètre exige une ligne dans la base et sa règle de saisie dans `apps/api/src/modules/configuration/parametres.ts` ; un test signale l'oubli.

| Clé | Valeur par défaut | Approbation | Public |
| --- | --- | --- | --- |
| `frais.achat.pourcentage` | 5 % | Quatre yeux | Oui |
| `frais.vente.pourcentage` | 3 % | Quatre yeux | Oui |
| `frais.conversion.pourcentage` | 1 % | Quatre yeux | Oui |
| `frais.envoi.pourcentage` | 2 % | Quatre yeux | Oui |
| `frais.retrait.pourcentage` | 1 % | Quatre yeux | Oui |
| `frais.retrait.minimum` | 1 USDT | Quatre yeux | Oui |
| `limites.achat.minimum` | 10 USD | Quatre yeux | Oui |
| `limites.achat.maximum` | 1 000 USD | Quatre yeux | Oui |
| `limites.vente.minimum` | 5 USDT | Quatre yeux | Oui |
| `limites.retrait.minimum` | 2 USDT | Quatre yeux | Oui |
| `retraits.identiteObligatoire` | vrai | Quatre yeux | Oui |
| `retraits.codeConfirmation` | vrai | Quatre yeux | Oui |
| `retraits.seuilSuperAdmin` | 1 000 USDT | Quatre yeux | Non |
| `envois.seuilControle` | 300 USDT | Quatre yeux | Non |
| `ordres.delaiPaiementMinutes` | 15 min | Quatre yeux | Oui |
| `ordres.validiteAdresseMinutes` | 30 min | Quatre yeux | Oui |
| `cours.dureeValiditeMinutes` | 15 min | Quatre yeux | Oui |
| `ordres.delaiCibleMinutes` | 30 min | Simple | Non |
| `retraits.delaiAnnonce` | 24 à 48 h | Simple | Oui |
| `parrainage.actif` | vrai | Quatre yeux | Oui |
| `parrainage.gainParInscription` | 0,05 USD | Quatre yeux | Oui |
| `parrainage.minimumRetrait` | 0,10 USD | Quatre yeux | Oui |
| `sessions.inactiviteClientMinutes` | 15 min | Simple | Oui |
| `sessions.inactiviteEquipeMinutes` | 30 min | Simple | Non |
| `connexion.essaisMaximum` | 3 | Simple | Non |
| `connexion.dureeBlocageMinutes` | 15 min | Simple | Non |
| `equipe.doubleAuthentificationObligatoire` | vrai | Quatre yeux | Non |
| `sessions.dureeMaximaleJours` | 30 j | Simple | Non |
| `codes.dureeValiditeMinutes` | 10 min | Simple | Oui |
| `codes.delaiRenvoiSecondes` | 60 s | Simple | Oui |
| `codes.essaisMaximum` | 5 | Simple | Non |
| `codes.envoisMaximumParHeure` | 5 | Simple | Non |
| `motDePasse.longueurMinimaleClient` | 8 | Simple | Oui |
| `motDePasse.longueurMinimaleEquipe` | 12 | Simple | Oui |
| `motDePasse.lienValiditeMinutes` | 30 min | Simple | Oui |
| `assistance.whatsapp` | à renseigner | Simple | Oui |
| `assistance.horaires` | 8 h à 20 h | Simple | Oui |
| `assistance.email` | support@congo-exchange.com | Simple | Oui |
| `maintenance.active` | faux | Simple | Oui |
| `maintenance.message` | à renseigner | Simple | Oui |
| `maintenance.debut` | à renseigner | Simple | Oui |
| `maintenance.fin` | à renseigner | Simple | Oui |
| `mobile.versionMinimale` | 1.0.0 | Simple | Oui |
| `mobile.miseAJourForcee` | faux | Simple | Oui |
| `mobile.messageMiseAJour` | Une nouvelle version est disponible. | Simple | Oui |
| `affichage.langueDefaut` | fr | Simple | Oui |
| `affichage.deviseDefaut` | USD | Simple | Oui |
| `affichage.themeDefaut` | systeme | Simple | Oui |
| `fichiers.tailleMaxKycMo` | 5 Mo | Simple | Oui |
| `exports.dureeValiditeJours` | 7 j | Simple | Oui |
| `kyc.delaiCibleHeures` | 24 h | Simple | Oui |
| `invitations.dureeValiditeHeures` | 48 h | Simple | Non |
| Réseaux (`cryptoReseaux`) | USDT TRC20 actif, 19 confirmations, minimum 10, frais 1 USDT ; USDT BEP20 inactif | Quatre yeux | Oui |
| Taux (`tauxChange`) | 2 400 FC, 600 XAF, 600 XOF pour 1 USD | Quatre yeux | Oui |
| Plafonds (`niveauxVerification`) | niveau 0 : 100 USD, sans retrait ; niveau 1 : 2 000 USD et 1 000 USDT ; niveau 2 : 10 000 USD et 5 000 USDT | Quatre yeux | Oui |

Pays, opérateurs Mobile Money (numéros marchands, minimums, maximums, instructions de paiement), cryptos et adresses de réserve sont des données gérées par leurs écrans.

### 8.7 Améliorations du schéma déjà repérées

- Ajouter une table de file de tâches si la file MySQL est retenue (annexe A, décision D3).
- Relier `operations.codeDevise`, `comptesRegistre.codeDevise` et `utilisateurs.codeDeviseAffichage` à `devises.code`, et `utilisateurs.niveauVerification` à `niveauxVerification.niveau`, par des clés étrangères.

---

## 9. Communication entre les applications

- Contrat : spécification OpenAPI 3.1 générée par l'API (`/api/openapi.json`), affichée par Swagger UI (`/api/docs`, réservée à l'équipe en production). Une route non documentée n'est pas terminée (`npm run docs:check`).
- Version : préfixe `/v1`. Une rupture de contrat crée `/v2` ; `/v1` reste servie tant que des versions mobiles l'utilisent.
- Types : le web et le mobile génèrent leurs types depuis le contrat (`npm run api:types`) ; jamais d'import de code de l'API.
- Format : JSON en UTF-8, champs en camelCase français identiques aux colonnes (`montantFrais`, `dateCreation`), montants en chaînes décimales, dates ISO 8601 en UTC.
- Liste paginée par curseur : `?curseur=&limite=` (100 au maximum), réponse `{ "donnees": [], "curseurSuivant": null }`.
- Chaque requête porte `X-Request-Id` (créé par l'API s'il manque), renvoyé dans les réponses et les erreurs.
- CORS : liste blanche des domaines du web (production et préproduction) ; le mobile n'est pas concerné par CORS.
- Le mobile envoie aussi `X-App-Version` et `X-Platform` pour le contrôle de version minimale.

---

## 10. Authentification et autorisations

### 10.1 Clients

- Mot de passe haché avec argon2id ; email vérifié par code ; blocage après les essais configurés (`connexion.essaisMaximum`).
- Jeton d'accès court et jeton de rafraîchissement en rotation, haché dans `sessions`, révocable, lié à un appareil.
- Web : l'API dépose les jetons en cookies `httpOnly`, `Secure`, `SameSite=Lax`, sur le domaine parent ; jamais de jeton dans `localStorage`. Protection CSRF pour les requêtes qui modifient des données.
- Mobile : jetons dans `expo-secure-store`, envoyés en `Authorization: Bearer` ; biométrie facultative pour déverrouiller.
- Code par email sur nouvel appareil, application d'authentification facultative avec codes de secours, déconnexion après inactivité (`sessions.inactiviteClientMinutes`).

### 10.2 Équipe

- Comptes distincts des clients (`membresEquipe`), créés uniquement par invitation ; validation en deux étapes (TOTP) obligatoire ; déconnexion après `sessions.inactiviteEquipeMinutes`.
- 7 rôles : Super administrateur, Agent de validation, Support et conformité, Finance, Auditeur (lecture seule), Marketing et contenu, Technique (supervision, aucun accès aux fonds).
- 41 permissions fines (`rolesPermissions`, accès complet ou lecture), vérifiées par l'API sur chaque route ; l'interface masque ce qui n'est pas autorisé mais ne décide de rien. La matrice de référence est la maquette `03-backoffice/19-equipe-et-roles` et l'annexe B du document de la base.
- Quatre yeux : retraits (deux validations), remboursements, ajustements de solde, modifications de paramètres sensibles.
- Toute action de l'équipe est écrite dans `evenementsAudit`, chaînée par empreinte SHA-256.

---

## 11. Conventions de nommage

| Élément | Convention | Exemple |
| --- | --- | --- |
| Tables | Français, camelCase, pluriel | `operations`, `comptesMobileMoney` |
| Colonnes | Français, camelCase, sans accent | `dateInscription`, `montantFrais` |
| Clés primaires | `id` et entité au singulier | `idUtilisateur`, `idOperation` |
| Valeurs d'énumération | camelCase sans accent | `enAttentePaiement` |
| Paramètres | Domaine, objet, propriété, en français | `frais.achat.pourcentage` |
| Routes d'API | Français, kebab-case, pluriel | `/v1/operations`, `/v1/comptes-mobile-money` |
| Champs JSON | Identiques aux colonnes | `montantTotal` |
| Codes d'erreur | MAJUSCULES, anglais technique proscrit, français sans accent | `OPERATION_EXPIREE`, `SOLDE_INSUFFISANT` |
| Fichiers TypeScript | camelCase, suffixe de rôle | `operations.service.ts`, `argent.ts` |
| Composants React | PascalCase | `CarteSolde.tsx`, `LigneOperation.tsx` |
| Hooks | `use` et camelCase | `useSolde` |
| Variables d'environnement | MAJUSCULES et soulignés | `BD_HOTE`, `EXPO_PUBLIC_API_URL` |
| Dossiers de routes web | Français, kebab-case | `mot-de-passe-oublie` |
| Sequelize | `tableName` explicite, `freezeTableName: true`, `createdAt: 'dateCreation'`, `updatedAt: 'dateModification'` (`dateInscription` pour utilisateurs) | |

---

## 12. Gestion des erreurs et validation

### 12.1 API

- Validation zod de chaque entrée (corps, paramètres, requête, en-têtes utiles) avant le contrôleur ; rejet en 422 avec le détail par champ.
- Erreurs métier typées levées par les services, traduites par un gestionnaire central unique :
  ```json
  { "erreur": { "code": "OPERATION_EXPIREE", "message": "Le délai de paiement est dépassé.", "details": {}, "idRequete": "req_8f2c41" } }
  ```
- Codes HTTP : 400 requête invalide, 401 non authentifié, 403 non autorisé, 404 introuvable, 409 conflit (idempotence, transition interdite), 422 validation, 429 limitation, 503 maintenance, 500 erreur interne (message générique, détail seulement dans les journaux).
- Jamais de donnée sensible dans une erreur ni dans un journal.

### 12.2 Web et mobile

- Validation des formulaires avec zod côté client pour le confort ; l'API reste la seule autorité.
- Correspondance code d'erreur vers message en français dans un fichier de messages par application.
- Erreur réseau : nouvel essai automatique pour les lectures, jamais pour une opération financière sans la même clé d'idempotence.
- Mobile : détection de la perte de réseau, bandeau hors connexion, données en cache datées, actions financières désactivées.

---

## 13. Stratégie de tests

| Niveau | API | Web | Mobile |
| --- | --- | --- | --- |
| Unitaire | Jest : services, calculs d'argent, machine à états, permissions | Vitest : formatage, hooks, composants | jest-expo : formatage, hooks, composants |
| Intégration | Supertest sur une base MySQL de test créée par les migrations | Testing Library avec API simulée selon le contrat | Testing Library avec API simulée |
| Contrat | Validation des réponses contre la spécification OpenAPI | Types générés à jour (`npm run api:types` sans écart) | Idem |
| Parcours | Scénarios d'achat, vente, retrait, litige de bout en bout | Playwright aux formats 390, 768 et 1440, thèmes clair et sombre | Maestro sur Android et iOS |
| Base | Migrations montantes puis descendantes ; schéma identique au SQL de référence | | |

Seuils : 100 % des fonctions d'argent, de registre et de transition de statut ; 80 % des services de l'API. Aucun test désactivé pour faire passer la CI.

---

## 14. Gestion des environnements

| Environnement | Usage | Base | Domaines (à valider) |
| --- | --- | --- | --- |
| Local | Développement | MySQL local | `localhost:4000` (API), `localhost:3000` (web), Expo |
| Préproduction | Recette | Base dédiée, données fictives | `api-preprod.congo-exchange.com`, `preprod.congo-exchange.com` |
| Production | Clients | Base de production | `api.congo-exchange.com`, `congo-exchange.com` |

- Chaque application a son `.env.example` versionné et ses fichiers `.env` non versionnés.
- API : en place : `NODE_ENV`, `PORT`, `BD_HOTE`, `BD_PORT`, `BD_NOM`, `BD_UTILISATEUR`, `BD_MOT_DE_PASSE`, `BD_MIGRATION_*` (compte des migrations, facultatif), `CORS_ORIGINES`, `PROXYS_DE_CONFIANCE`, `LIMITE_REQUETES_PAR_MINUTE`, `LIMITE_AUTHENTIFICATION_PAR_MINUTE`, `JWT_SECRET_ACCES`, `JWT_SECRET_RAFRAICHISSEMENT`, `CLE_CHIFFREMENT`, `URL_WEB`, `COOKIES_DOMAINE`, `SMTP_*` (obligatoires en production), `COURS_FOURNISSEUR` et `COURS_CLE_API` (facultatives : sans elles, aucun cours n'est relevé), `EXPO_PUSH_ACTIF` et `EXPO_PUSH_JETON` (facultatives : sans elles, aucune notification n'est envoyée aux téléphones), `STOCKAGE_DOSSIER` (obligatoire en production, hors de `public_html`), `NIVEAU_JOURNAL` ; ajoutées avec leur module : `SMS_*`, `TRON_*`. Variables validées au démarrage ; l'API refuse de démarrer si l'une manque.
- Web : en place : `API_URL` (serveur), `NEXT_PUBLIC_URL_SITE`, `NEXT_PUBLIC_ENVIRONNEMENT`, `NEXT_PUBLIC_API_URL` (navigateur, figée au build), `GALERIE_COMPOSANTS` (hors production). En production, l'API doit définir `COOKIES_DOMAINE` au domaine parent du site et de l'API.
- Mobile : `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_ENVIRONNEMENT` (`local`, `preproduction`, `production`) ; profils EAS `development`, `preview`, `production`. Aucun secret dans l'application.
- Sur cPanel, les variables de production se saisissent dans « Setup Node.js App », jamais dans un fichier du dossier public.

---

## 15. Stratégie de déploiement

### 15.1 Contraintes de l'hébergement cPanel

- Les applications Node.js tournent sous Phusion Passenger via « Setup Node.js App » : pas de processus permanent libre, pas de choix de port, redémarrage par l'interface ou par `tmp/restart.txt`, arrêt possible après inactivité.
- Mémoire et processus limités par compte (souvent CloudLinux) : compiler hors du serveur, n'envoyer que le résultat.
- Pas de Redis ni de processus de fond garantis : les tâches planifiées passent par les cron jobs de cPanel, qui lancent un script Node de l'API (`node dist/jobs/lancer.js <tache>`), et la file de tâches est une table MySQL (décision D3).
- Pas d'outil de supervision hébergeable sur place (Prometheus, Loki) : journaux Passenger et envoi vers un service externe (décision D4).
- Points à vérifier chez l'hébergeur avant la phase 1 : versions Node.js proposées, accès SSH, limites mémoire, nombre d'applications Node, accès cron, AutoSSL, sauvegardes.

### 15.2 API

1. La CI construit `apps/api` (compilation TypeScript) et exécute lint, types et tests.
2. Envoi du dossier compilé, de `package.json` et de `package-lock.json` sur le serveur (SSH ou déploiement Git de cPanel), installation des dépendances de production.
3. `npm run db:migrate` sur la base de production, après une sauvegarde.
4. Redémarrage de l'application Passenger, contrôle de `/health/ready`.

### 15.3 Web

1. `next build` avec la sortie `standalone` dans la CI.
2. Copie de `.next/standalone`, `.next/static` et `public` dans le dossier de l'application ; point d'entrée `server.js` déclaré dans « Setup Node.js App ».
3. Redémarrage, contrôle des pages principales.

### 15.4 Base de données

- Comptes MySQL séparés : un compte d'administration pour les migrations, un compte applicatif limité à `SELECT`, `INSERT`, `UPDATE`, `DELETE` sur `congoExchange`.
- Sauvegarde complète quotidienne (cron `mysqldump` et sauvegardes cPanel), conservée hors du serveur ; test de restauration chaque mois.
- Une migration de production est toujours précédée d'une sauvegarde et testée en préproduction.

### 15.5 Mobile

- Identifiants d'application, comptes Google Play Console et Apple Developer au nom de Fold Company SARL (décision D7).
- EAS Build pour les binaires signés (clés gérées par EAS, jamais dans Git) ; EAS Submit vers les tests internes Google Play et TestFlight, puis la production.
- EAS Update pour les correctifs JavaScript compatibles ; une mise à jour native passe par les stores, et la version minimale se règle dans le back-office.
- Exigences des stores : politique de confidentialité en ligne, suppression de compte depuis l'application (déjà maquettée), déclaration des données collectées, et, pour une application d'échange de cryptomonnaies, preuve des autorisations réglementaires dans chaque pays de diffusion (à vérifier avec le service juridique).

---

## 16. Conventions Git et workflow

- Dépôt : https://github.com/Akon2020/CongoExchange.git. `main` est la branche principale, alimentée par le propriétaire ; `develop` est la seule branche de travail.
- Avant de commencer : `git switch develop`, `git pull origin develop`, `git status`.
- Commits au format Conventional Commits, en français, à l'impératif, une portée par application si utile :

| Type | Usage |
| --- | --- |
| `feat` | Nouvelle fonctionnalité, écran, route |
| `fix` | Correction de bug |
| `update` | Évolution d'une fonctionnalité existante |
| `refactor` | Restructuration sans changement de comportement |
| `style` | Mise en forme visuelle sans changement de logique |
| `docs` | Documentation, CLAUDE.md, walkthrough.md, Swagger |
| `test` | Tests |
| `perf` | Performances |
| `chore` | Dépendances, configuration, outillage |
| `ci` | Intégration continue |

```text
feat(api/operations): ajoute la création d'un achat avec clé d'idempotence
feat(web/admin): ajoute l'écran Règles et limites
fix(mobile): corrige l'arrondi des montants USDT
docs: met à jour la feuille de route
```

- Un commit par ensemble cohérent ; pas de changements sans rapport dans un même commit ; pas plus d'une application par commit, sauf changement de contrat qui l'exige (le dire dans le message).
- À chaque intervention significative : mettre à jour `walkthrough.md`, et `CLAUDE.md` si une règle ou une décision change.

---

## 17. État actuel du développement

Au 2 janvier 2027, la conception est terminée, les socles de l'API, du web et du mobile sont en place, et la phase 2 (comptes, équipe, permissions, audit) est écrite pour l'API, le web et le mobile. La phase 3 (configuration et référentiels) est écrite pour les trois applications, de même que la phase 4 (cours, marchés, registre et portefeuille), sauf les adresses de dépôt. La phase 5 (vérification d'identité et fichiers) est écrite pour les trois applications. La phase 6 (opérations) est écrite pour les trois applications, sauf les dépôts. La phase 7 est commencée : l'API des notifications, des envois, de l'assistance, des litiges, des remboursements, des ajustements et du rapprochement est écrite. Le mobile a été essayé sur un téléphone Android, pas encore sur iOS.

| Élément | État | Emplacement |
| --- | --- | --- |
| Audit du site actuel | Fait | `docs/references/audit-site-actuel` (hors Git) |
| Identité visuelle v1.0 | Validée | `docs/design/00-branding` |
| Design system et tokens | Fait (React Native ; version web générée dans `apps/web`) | `docs/design/02-design-system` |
| Maquettes mobiles | 107 écrans, clair et sombre | `docs/design/03-ecrans-mobile` |
| Maquettes web | 116 écrans, 3 formats, 2 thèmes | `docs/design/04-ecrans-web` |
| Base de données v1.0 | Schéma chargé et testé sur MySQL 8.0 dans un environnement de test, pas encore en production | `docs/base-de-donnees` |
| `apps/api` | Socle de la phase 1.1, phase 2 (CI réussie sur Node.js 22 et 24), phase 3, phase 4 (sans les adresses de dépôt, D6), phase 5, phase 6 (sans les dépôts, D6), notifications, assistance, litiges, ajustements et rapprochement de la phase 7 | `apps/api` |
| `apps/web` | Socle de la phase 1.2, écrans de la phase 2 (CI réussie sur Node.js 22 et 24), de la phase 3, de la phase 4, de la phase 5 et de la phase 6 (sans les dépôts, D6) | `apps/web` |
| `apps/mobile` | Socle de la phase 1.3, écrans de la phase 2 (CI réussie sur Node.js 24, essayés sur un téléphone Android), de la phase 3, de la phase 4, de la phase 5 et de la phase 6 (sans les dépôts, D6) ; restent le build et l'essai iOS | `apps/mobile` |
| Déploiement, configuration cPanel | Non commencés | |

Incohérences repérées, à traiter en phase 0 :

- Dans les tokens clairs, `text3` sur `surface2` donne un contraste de 4,497 pour 4,5 exigé : assombrir légèrement `text3` à la prochaine révision du design system.
- Les bandeaux de maintenance du web n'ont pas de maquette : ils reprennent le composant d'alerte du design system, à valider.
- Le menu mobile ouvert du site public n'a pas de maquette : celui du socle reprend le style du menu du back-office, à valider.
- Les maquettes mobiles sont au format Android : définir les adaptations iOS (zones sûres, retour par geste, feuilles natives) sans nouvelles maquettes complètes.
- Les captures d'écran demandées par les stores ne sont pas préparées ; les icônes et l'écran de démarrage le sont.

---

## 18. Fonctionnalités déjà implémentées

Côté API, la phase 2 est implémentée et testée : inscription, vérification de l'email, connexion, code sur nouvel appareil, sessions et appareils, mot de passe oublié, blocage, application d'authentification et codes de secours ; équipe (invitation, première connexion, rôles, suspension), permissions sur chaque route, journal d'audit chaîné et vérifiable, « Mon profil ».

La phase 3 de l'API est aussi implémentée et testée : lecture publique des paramètres, pays, opérateurs, devises, cryptos, réseaux et plafonds ; pour l'équipe, demandes de modification, approbation, refus, annulation, historique et restauration, sur les paramètres et les référentiels ; modèles de messages avec envoi d'essai. Pendant la maintenance, l'API refuse les nouvelles opérations.

La phase 4 de l'API est implémentée et testée, sauf les adresses de dépôt : registre en partie double, soldes et contrôle nocturne ; relevé et allègement des cours, lancés par cron ; marchés, historique des cours et favoris ; portefeuille estimé dans la devise du client ; lecture de l'activité et du détail d'une opération ; préférences du compte. Aucun cours n'est relevé tant que `COURS_FOURNISSEUR` n'est pas renseigné (D6).

La phase 5 de l'API est implémentée et testée : fichiers chiffrés dans un dossier privé, envoi des photos, demande de vérification, file et examen par l'équipe, décision qui change le niveau et prévient le client par email ; liste et fiche des clients, suspension, notes internes. La relance des vérifications incomplètes, l'export des clients et le message envoyé depuis la fiche viennent avec la phase 7.

La phase 6 de l'API est implémentée et testée, sauf les dépôts : cotations, comptes Mobile Money, achat, vente, conversion, envoi entre clients et retrait avec code ; clé d'idempotence, plafonds, expiration, écritures du registre ; pour l'équipe, file de validation avec contrôles et preuves, double validation des retraits, contrôle des envois bloqués. Sans fournisseur du réseau Tron (D6), l'équipe vérifie les confirmations et saisit le TXID.

La phase 7 de l'API est commencée : centre de notifications et préférences du client, annonces de chaque étape dans sa langue, notifications des téléphones par Expo Push (éteintes tant que `EXPO_PUSH_ACTIF` n'est pas réglé), file d'envoi chiffrée, relancée par cron et visible par l'équipe. Une nouvelle annonce s'ajoute dans `apps/api/src/modules/notifications/evenements.ts`, avec ses modèles de messages. Les demandes d'assistance sont en place : messages, images jointes, notes internes, prise en charge et résolution. Les litiges aussi : ouverture par l'équipe, preuves, vérifications, question au client, refus ou remboursement validé puis payé par une autre personne ; de même pour l'ajustement d'un solde. Le rapprochement compare le relevé d'un compte marchand, importé en CSV, avec les achats validés ; la journée se clôture quand tous les écarts sont expliqués.

Côté web, les écrans de la phase 2 utilisent cette API : inscription, connexion, mot de passe oublié, profil et sécurité du client (mot de passe, appareils, application d'authentification, codes de secours) ; connexion et invitation de l'équipe, menu selon les permissions, équipe et rôles, « Mon profil », journal d'audit et son détail.

Les écrans de la phase 3 aussi : taux et frais, règles et limites, pays et opérateurs, cryptos et réseaux, paramètres généraux, modèles de messages, modifications (approbation, refus, annulation, restauration), moyens de paiement, réglage de la version de l'application. Un bandeau annonce la maintenance prévue ou en cours sur le site public, à la connexion et dans l'espace client.

Ceux de la phase 4 aussi : tableau de bord, marchés et favoris, détail d'une crypto avec graphique, portefeuille, activité avec filtres, détail d'une opération. Les soldes peuvent être cachés ; ce choix reste sur l'appareil.

Ceux de la phase 5 aussi : vérification d'identité du client ; file et examen des identités, liste et fiche des clients, suspension et notes internes.

Ceux de la phase 6 aussi, sauf les dépôts : achat, vente, conversion, envoi, retrait, suivi d'une opération et comptes Mobile Money ; file de validation, détail d'un ordre, retraits et transferts du back-office.

Côté mobile, les écrans de la phase 2 utilisent cette API : présentation, inscription, connexion, mot de passe oublié, profil, informations, sécurité (mot de passe, appareils, application d'authentification, codes de secours), déverrouillage biométrique et verrouillage après inactivité.

Ceux de la phase 3 aussi : la configuration est lue au lancement et suivie pendant l'usage ; écran et bandeaux de maintenance, mise à jour obligatoire qui bloque l'application, mise à jour proposée.

Ceux de la phase 4 aussi : accueil, marchés avec recherche et favoris, détail d'une crypto, portefeuille, détail d'un actif, activité avec filtres, détail d'une opération, états hors connexion.

Ceux de la phase 5 aussi : vérification d'identité avec la caméra (document et selfie), relecture et suivi de la demande.

Ceux de la phase 6 aussi, sauf les dépôts : achat, vente, conversion, envoi, retrait, suivi d'une opération, lecture d'une adresse par QR code et comptes Mobile Money.

Le socle de l'API comprend : configuration validée au démarrage, connexion MySQL, migration et données de référence identiques au SQL de référence, erreurs, journaux masqués, CORS, limitation, `/health/live`, `/health/ready`, contrat OpenAPI et Swagger UI (réservés à l'équipe connectée en production).

Côté web, le socle comprend : tokens et thèmes, français et anglais, composants de base, gabarits public, authentification, client et back-office, page 404, client d'API typé. L'accueil public et le tableau de bord du back-office ne montrent que le gabarit ; les liens vers les écrans à venir mènent à la page 404.

Côté mobile, le socle comprend : tokens et thèmes, français et anglais, composants de base, barre du bas et feuille « Échanger », réglage du thème et de la langue, gestion hors connexion, écrans d'erreur et de lien introuvable, client d'API typé, profils EAS. Les autres écrans affichent « en cours de construction ».

Les autres livrables sont des livrables de conception :

- maquettes validées de toutes les fonctionnalités des sections 2.2 et 2.3 ;
- schéma MySQL complet avec contraintes, déclencheurs, vues et données de référence, et sa documentation ;
- règles d'architecture, de sécurité et de configuration décrites dans ce document.

---

## 19. Fonctionnalités restantes

Le détail, l'ordre et les dépendances sont dans la section 20.

| Module | API | Web client | Back-office | Mobile |
| --- | --- | --- | --- | --- |
| Socle (structure, configuration, erreurs, journaux, CI) | Fait | Fait | Fait | Fait sur Android, à valider sur iOS |
| Authentification et sessions | Fait | Fait | Fait | Fait sur Android, à valider sur iOS |
| Équipe, rôles, permissions, audit | Fait | | Fait (export du journal à faire) | |
| Configuration et référentiels | Fait | Fait (bandeaux de maintenance) | Fait | Fait, à essayer sur un téléphone |
| Cours et marchés | Fait (fournisseur à valider, D6) | Fait | | Fait, à essayer sur un téléphone |
| Registre et portefeuille | Fait (adresses de dépôt à faire) | Fait (reçu et export à faire) | À faire | Fait, à essayer sur un téléphone |
| KYC, fichiers et fiche client | Fait | Fait | Fait | Fait, à essayer sur un téléphone |
| Achat et vente | Fait | Fait | Fait | Fait, à essayer sur un téléphone |
| Conversion et envoi | Fait | Fait | Fait | Fait, à essayer sur un téléphone |
| Dépôt et retrait | Retrait fait, dépôt à faire (D6) | Retrait fait, dépôt à faire (D6) | Retrait fait, dépôt à faire (D6) | Retrait fait, à essayer sur un téléphone ; dépôt à faire (D6) |
| Notifications | Fait (SMS à faire, D6) | À faire | À faire | À faire |
| Parrainage | À faire | À faire | À faire | À faire |
| Support, litiges, remboursements | Fait | À faire | À faire | À faire |
| Rapprochement et rapports | Rapprochement fait, rapports à faire | | À faire | |
| Contenus, annonces, site public | À faire | À faire | À faire | À faire |
| Supervision | À faire | | À faire | |
| Données personnelles | À faire | À faire | À faire | À faire |
| Déploiement et publication | À faire | À faire | À faire | À faire |

---

## 20. Feuille de route globale

Chaque phase indique l'application concernée, ses dépendances et ses critères de fin. Une phase est terminée quand tous ses critères sont vérifiés par des commandes exécutées, pas seulement quand le code est écrit. Les phases 1 à 3 posent les fondations ; ensuite, chaque module se livre verticalement (API, puis web, puis mobile) écran par écran, à partir des maquettes.

### Phase 0 : décisions et préparation (documentation)

- Objectif : lever les décisions de l'annexe A et préparer les entrées des phases suivantes.
- Tâches : valider les décisions restantes de l'annexe A ; exporter les icônes (Android adaptative, iOS, favicon, image de partage) ; vérifier l'hébergement cPanel (version Node.js, SSH, cron, mémoire).
- Dépend de : rien.
- Fini quand : chaque décision est inscrite dans l'annexe B, les tokens web existent et sont relus, la fiche de l'hébergement est remplie.

### Phase 1 : socles techniques (les trois applications, en parallèle)

1.1 API
- Tâches : initialiser Express et TypeScript ; variables d'environnement validées ; connexion Sequelize ; première migration reproduisant le SQL de référence ; seeders des données de référence ; requêtes identifiées, journaux, gestionnaire d'erreurs, helmet, CORS, limitation ; `/health/live` et `/health/ready` ; Swagger UI et `docs:check` ; Jest et Supertest ; CI.
- Dépend de : phase 0 (D1, D3).
- Fini quand : lint, types, tests et build passent en CI ; migrations montantes et descendantes passent ; le schéma obtenu est identique au SQL de référence (comparaison des structures) ; `/api/docs` s'affiche.

1.2 Web
- Tâches : initialiser Next.js (App Router, `standalone`) ; tokens en variables CSS et Tailwind ; Figtree ; thèmes ; next-intl ; composants de base du design system ; gabarits public, authentification, client et back-office (barres latérales, navigation mobile) ; client d'API généré ; Vitest, Playwright ; CI.
- Dépend de : phase 0 (tokens web), 1.1 pour le client d'API.
- Fini quand : les gabarits correspondent aux maquettes aux formats 390, 768 et 1440 dans les deux thèmes ; lint, types, tests et build passent.

1.3 Mobile
- Tâches : initialiser Expo (expo-router, TypeScript) ; thème depuis les tokens ; police ; barre du bas et feuille « Échanger » ; composants de base ; client d'API généré ; gestion réseau ; profils EAS ; identifiants d'application ; jest-expo ; CI.
- Dépend de : phase 0 (D7), 1.1 pour le client d'API.
- Fini quand : l'application démarre sur un émulateur Android et un simulateur iOS ; un build EAS `preview` réussit sur les deux plateformes ; lint, types et tests passent.

### Phase 2 : identité, accès et équipe

- API : inscription, vérification d'email, connexion, rafraîchissement, déconnexion, mot de passe oublié, sessions et appareils, tentatives et blocage, TOTP et codes de secours ; équipe : invitation, première connexion, 2FA obligatoire, rôles et permissions, middleware de permissions ; service d'audit chaîné.
- Web : écrans d'authentification client ; connexion et 2FA du back-office ; équipe et rôles ; mon profil ; journal d'audit en lecture.
- Mobile : présentation, inscription, connexion, code, mot de passe oublié, sécurité, biométrie.
- Dépend de : phase 1.
- Fini quand : parcours testés de bout en bout ; une route sans permission renvoie 403 ; les jetons ne sont jamais lisibles par le JavaScript du navigateur ; les entrées d'audit sont chaînées et vérifiables.

### Phase 3 : configuration et référentiels

- API : service de configuration avec cache ; `GET /v1/config/public` ; demandes de modification, approbation, restauration ; pays, devises, taux, opérateurs, comptes marchands, cryptos, réseaux, adresses de réserve ; maintenance et version minimale.
- Web : écrans Configuration du back-office ; bandeaux de maintenance.
- Mobile : lecture de la configuration au démarrage ; écrans maintenance et mise à jour.
- Dépend de : phase 2.
- Fini quand : aucune valeur métier n'est écrite dans le code (contrôle par recherche) ; une modification sensible ne s'applique qu'après approbation par une autre personne ; le mobile bloque bien une version inférieure à la version minimale.

### Phase 4 : cours, marchés, registre et portefeuille

- API : tâche d'actualisation des cours ; marchés et favoris ; service de registre en partie double ; comptes et soldes ; adresses de dépôt ; contrôle nocturne des soldes.
- Web et mobile : tableau de bord, marchés, détail crypto, portefeuille, activité, détail d'opération.
- Dépend de : phase 3 (D6 pour le fournisseur de cours).
- Fini quand : chaque transaction du registre est équilibrée (test) ; `soldesComptes` égale `vueSoldesRecalcules` ; les écrans affichent les états chargement, vide et erreur.

### Phase 5 : vérification d'identité et fichiers

- API : stockage des fichiers chiffrés (D5), demandes de vérification, décisions, niveaux et plafonds.
- Web : vérification d'identité client ; file et examen KYC du back-office ; fiche client.
- Mobile : capture des documents et du selfie avec la caméra.
- Dépend de : phase 2, D5.
- Fini quand : aucun fichier n'est accessible par une URL publique ; une décision change le niveau et les plafonds ; tout est audité.

### Phase 6 : opérations

- API : achat (paiement Mobile Money déclaré, preuve, validation), vente (adresse d'envoi, confirmations, paiement), conversion, envoi entre clients (seuil de contrôle), dépôt (détection sur le réseau Tron), retrait (code, double validation, diffusion) ; machine à états ; idempotence ; notifications des étapes.
- Web : parcours client complets ; file de validation, détail d'ordre, validation de vente, dépôts, retraits, transferts.
- Mobile : parcours Échanger et Portefeuille complets.
- Dépend de : phases 4 et 5, D3, D6.
- Fini quand : chaque parcours passe en test de bout en bout ; une double soumission ne crée qu'une opération ; une même personne ne peut pas donner les deux validations ; les frais appliqués sont ceux de la création de l'opération.

### Phase 7 : notifications, support, litiges et rapprochement

- API : envois email, SMS et push via `envoisMessages` et `modelesMessages` ; tickets ; litiges, remboursements, ajustements ; import des relevés et rapprochement.
- Web : notifications, assistance ; support, litiges, rapprochement, ajustement de solde, rapports.
- Mobile : notifications push et centre de notifications, assistance.
- Dépend de : phase 6.
- Fini quand : un remboursement n'est exécuté qu'après validation par Finance ; une journée de relevé ne se clôture qu'avec tous les écarts expliqués ; les échecs d'envoi sont relancés et visibles.

### Phase 8 : croissance et site public

- API : parrainage (gains, contrôles), annonces, contenus versionnés, FAQ, demandes de contact.
- Web : site public complet (SEO, sitemap, Open Graph), consentement cookies, parrainage, annonces et contenus du back-office.
- Mobile : parrainage, annonces.
- Dépend de : phase 3 (peut avancer en parallèle des phases 4 à 7 pour le site public).
- Fini quand : les pages publiques passent un audit d'accessibilité et de performance ; aucun cookie non essentiel avant consentement.

### Phase 9 : supervision et sécurité

- API : santé détaillée, métriques, envoi des journaux et traces vers l'outil retenu (D4), règles d'alerte, incidents, suivi des tâches, événements de sécurité, blocage d'adresses, statistiques journalières, versions.
- Web : écrans Supervision du back-office.
- Dépend de : phases 1 à 7, D4.
- Fini quand : une alerte de test se déclenche et crée un incident ; les journaux ne contiennent aucune donnée personnelle en clair.

### Phase 10 : données personnelles

- API : export des données, suppression de compte avec conditions, effacement selon la durée de conservation.
- Web et mobile : écrans Données et compte.
- Dépend de : phase 6.
- Fini quand : un export contient toutes les catégories annoncées ; une suppression anonymise les données sans casser le registre.

### Phase 11 : mise en production

- Tâches : préproduction cPanel complète ; tests de charge raisonnables ; revue de sécurité ; sauvegardes et restauration testées ; déploiement de production de l'API et du web ; publication sur Google Play (tests internes, puis production) et l'App Store (TestFlight, puis production).
- Dépend de : toutes les phases précédentes, D1, D2, D7, contenus légaux définitifs.
- Fini quand : production accessible en HTTPS ; restauration testée ; applications acceptées par les deux stores ; `walkthrough.md` à jour.

---

## Annexe A : décisions à valider

| N° | Décision | Proposition | Bloque |
| --- | --- | --- | --- |
| D1 | Hébergement cPanel : version Node.js (22.13 au minimum), SSH, mémoire, cron, nombre d'applications Node ; MySQL 8.0 et non MariaDB, droit de créer des déclencheurs (`SUPER` ou `log_bin_trust_function_creators` si la journalisation binaire est active) | Vérifier chez l'hébergeur ; le socle de l'API vise Node.js 22 et 24 en attendant | Phase 11 |
| D2 | Domaines et back-office | Web sur `congo-exchange.com`, API sur `api.congo-exchange.com`, back-office sous `/admin` ou sur `admin.congo-exchange.com` | Phases 1 et 11 |
| D3 | File de tâches et tâches planifiées | File en table MySQL et cron cPanel, faute de Redis | Phases 1 et 6 |
| D4 | Outil de supervision | Service externe pour journaux, traces et erreurs | Phase 9 |
| D5 | Stockage des fichiers (KYC, preuves) | En place : dossier privé du serveur, contenus chiffrés par l'API (`STOCKAGE_DOSSIER`). À confirmer, ou à remplacer par un stockage objet compatible S3 sans changer le reste du code ; prévoir ce dossier dans les sauvegardes | Phase 11 |
| D6 | Fournisseurs externes | Cours crypto : CoinGecko proposé et déjà branché, à activer par `COURS_FOURNISSEUR` ; vérifier ses conditions d'usage commercial et la formule adaptée à un relevé par minute. Réseau Tron : fournisseur, et surtout création des adresses de dépôt et garde des clés privées. SMS, email, Expo Push | Phases 4, 6, 7 |
| D7 | Publication mobile | Identifiant proposé `com.congoexchange.app` et nom « Congo Exchange » (définitifs après la première publication), comptes développeurs au nom de Fold Company SARL, autorisations réglementaires par pays | Phases 1.3 et 11 |
| D9 | Adaptations iOS | Appliquer les maquettes Android avec les conventions iOS, sans nouvelles maquettes complètes | Phase 1.3 |
| D11 | Langue des commits | Français (règle actuelle), même si la convention Conventional Commits est souvent illustrée en anglais | Toutes |
| D12 | Valeurs par défaut estimées | Confirmer les frais de conversion et d'envoi, les taux XAF et XOF, les plafonds, les seuils, les réglages BEP20, et le calcul des frais de retrait (le plus élevé entre le pourcentage, le minimum et les frais du réseau) | Phases 3 et 6 |
| D13 | Visibilité du dépôt GitHub | Le dépôt répond sans authentification ; le passer en privé s'il ne doit pas être public | Immédiat |
| D14 | Limites de requêtes de l'API | Par minute et par adresse IP : 300 (`LIMITE_REQUETES_PAR_MINUTE`) et 20 pour la connexion et les codes (`LIMITE_AUTHENTIFICATION_PAR_MINUTE`), valeurs estimées | Phase 11 |
| D15 | Règles des comptes | Confirmer les valeurs estimées : session de 30 jours au maximum, 5 essais par code, 5 codes par heure | Phase 11 |
| D16 | Envoi des emails | Serveur SMTP et adresse d'expédition | Phase 11 |
| D17 | Frais de dépôt | La maquette « Taux et frais » montre un frais de dépôt, sans paramètre dans la base ; affiché « À définir » en attendant : gratuit, ou nouveau paramètre | Phase 6 |
| D18 | Conservation des pièces d'identité | Durée légale à fixer par pays, après une décision ou la fermeture du compte ; en attendant, les images d'une demande sont gardées sans limite | Phase 10 |
| D19 | Niveau de risque d'un client | La fiche client des maquettes affiche un risque (« Faible »), sans règle de calcul connue ; absent de l'API en attendant | Phase 9 |
| D20 | Relances des messages | Valeurs estimées : nouvel essai après 1, 5, 30 puis 120 minutes ; un code n'est plus renvoyé après 3 minutes, une invitation après 3 heures ; un message abandonné reste relançable 7 jours | Phase 11 |
| D21 | Catégories de notifications | La maquette mobile propose « Cours des cryptos » et « Lettre d'information », absentes de la base et de la maquette web ; non proposées en attendant | Phase 7 |
| D22 | Réponses types de l'assistance | La maquette du support les propose, mais aucun écran ne permet de les écrire ; textes et écran à définir | Phase 7 |
| D23 | Traitement des litiges | La maquette affiche un objectif de 48 h, sans paramètre dans la base ; non fourni par l'API en attendant. Confirmer les trois vérifications exigées avant un remboursement : paiement présent au relevé, livraison vérifiée, titulaire du compte vérifié | Phase 7 |
| D24 | Format des relevés Mobile Money | Aucun relevé réel n'est disponible : l'API lit un modèle CSV (colonnes `idTransaction`, `date`, `montant`, `numeroPayeur`). Fournir un relevé de chaque opérateur pour lire directement leurs fichiers, et dire si les sorties (paiement des ventes) doivent être rapprochées | Phase 7 |

---

## Annexe B : journal des décisions

| Date | Décision |
| --- | --- |
| 18/12/2026 | Identité visuelle v1.0 validée : jaune Kivu, Nuit Congo, Figtree, vague tricolore. |
| 18/12/2026 | Mobile : 4 onglets et action centrale « Échanger » ; les transactions forment le Portefeuille. |
| 18/12/2026 | Trois applications indépendantes : `apps/api` (Node.js, Express, TypeScript), `apps/web` (Next.js), `apps/mobile` (React Native, Expo). |
| 18/12/2026 | L'API sert le web et le mobile ; ORM Sequelize, base MySQL ; documentation Swagger UI. |
| 18/12/2026 | Toutes les règles métier sont configurables depuis le back-office. |
| 18/12/2026 | Méthode : l'interface avant le code. |
| 18/12/2026 | Back-office : 7 rôles, règle des quatre yeux, supervision intégrée. |
| 18/12/2026 | Litiges et remboursements, rapprochement, suppression de compte et export des données ajoutés. |
| 26/12/2026 | Base de données v1.0 : tables en français, camelCase au pluriel, clés `idEntite`, références publiques, clés de paramètres en français. |
| 27/12/2026 | Application mobile publiée sur Google Play et sur l'App Store. |
| 27/12/2026 | API et web hébergés sur un serveur cPanel. |
| 27/12/2026 | Dépôt unique `Akon2020/CongoExchange` ; racine réorganisée en `apps/` et `docs/`. |
| 27/12/2026 | Maquettes PNG, captures d'audit et inspirations conservées hors Git ; index, planches de contrôle, branding, tokens et base de données versionnés. |
| 27/12/2026 | API : TypeScript 6.0 compilé en CommonJS (compatible Passenger), migrations en TypeScript qui exécutent des fichiers SQL figés, lancées depuis `dist/`. |
| 27/12/2026 | Contrat OpenAPI et Swagger UI fermés en production jusqu'à l'authentification de l'équipe (phase 2). |
| 27/12/2026 | Web : Tailwind CSS alimenté par les tokens générés (D8) ; valeurs par défaut de Tailwind désactivées. |
| 27/12/2026 | Tokens : clés de statut alignées sur les valeurs de la base (D10). |
| 27/12/2026 | Web : adresses en français sans préfixe, anglais sous `/en`, sans détection automatique ni cookie de langue ; pages rendues en statique. |
| 27/12/2026 | Mobile : un identifiant et un nom par environnement (suffixes `.dev` et `.preprod`), pour installer les trois versions côte à côte. |
| 27/12/2026 | Mobile : hors connexion, une opération échoue aussitôt et n'est jamais mise en attente ni renvoyée automatiquement. |
| 27/12/2026 | API : session relue en base à chaque requête ; jeton d'accès de 5 minutes, jeton de rafraîchissement renouvelé à chaque usage. |
| 27/12/2026 | API : l'inactivité ferme les sessions du web et du back-office ; l'application mobile se verrouille elle-même. |
| 27/12/2026 | API : le contrat OpenAPI et Swagger UI sont ouverts à l'équipe connectée en production. |
| 27/12/2026 | API : le premier Super administrateur est créé par une commande, sur le serveur ; les suivants par invitation. |
| 27/12/2026 | Base : colonnes de sécurité des comptes et des sessions, table `verrous` (ordre des écritures du journal d'audit), 8 paramètres de comptes. |
| 27/12/2026 | Mobile : projet EAS `congo-exchange` créé dans le compte Expo `akon1703` ; clé de signature Android gérée par EAS ; seul `apps/mobile` est envoyé (`.easignore`). |
| 27/12/2026 | Git : `main` créée sur GitHub à partir de `develop`, à la demande du propriétaire ; elle devient la branche principale, le travail continue sur `develop`. |
| 27/12/2026 | Web : le navigateur appelle l'API directement avec les cookies ; les données d'un compte ne passent jamais par le rendu serveur. Sans session, une page privée renvoie à la connexion. |
| 27/12/2026 | Web : session fermée après inactivité, avec un écran de reprise ; aucune actualisation automatique ne la prolonge. |
| 27/12/2026 | Web : l'inscription se fait en trois étapes sur une seule adresse ; les codes se saisissent dans la page de connexion ou d'inscription. |
| 27/12/2026 | Mobile : jeton de rafraîchissement dans le stockage sécurisé du système, jeton d'accès en mémoire ; après inactivité, verrouillage si la biométrie est active, sinon fermeture de la session. |
| 27/12/2026 | Mobile : seule une biométrie forte déverrouille l'application, sans repli sur le code du téléphone ; le mot de passe du compte reste possible. |
| 27/12/2026 | Mobile : l'inscription demande le prénom et le nom, absents des maquettes et exigés par la base. |
| 27/12/2026 | API : transactions en `READ COMMITTED` ; les lignes à protéger sont verrouillées explicitement (`SELECT ... FOR UPDATE`). |
| 27/12/2026 | Configuration : paramètres et référentiels passent par une même demande de modification ; un réglage simple s'applique aussitôt, un réglage sensible et tout référentiel attendent une autre personne. |
| 27/12/2026 | Configuration : une seule demande en attente par réglage ; l'approbation est refusée si la valeur a changé entre-temps. |
| 27/12/2026 | Moyens de paiement : un numéro marchand ou une adresse de réserve ne se modifie pas, il se remplace ; un seul est en service par opérateur et par réseau. Une adresse n'est activée qu'une fois testée. |
| 27/12/2026 | Mobile : sous la version minimale, l'application est bloquée ; « mise à jour forcée » bloque aussi toute version plus ancienne que la dernière publiée. |
| 27/12/2026 | Web : les réglages modifiés sur un écran sont envoyés ensemble, avec un seul motif ; un réglage en attente d'approbation est verrouillé jusqu'à la décision. |
| 27/12/2026 | Web : dans les textes mis en forme, l'italique s'écrit entre tirets bas ; l'étoile simple reste un caractère, car les codes à composer en contiennent (`*501#`). |
| 28/12/2026 | Mobile : la maintenance et la mise à jour obligatoire couvrent l'application au lieu d'être des adresses ; sans réponse de l'API, l'application s'ouvre normalement. |
| 28/12/2026 | API : dans le registre, un solde vaut les crédits moins les débits ; positif sur un compte client, il est négatif sur un compte de réserve. Un compte client ne peut pas devenir négatif. |
| 28/12/2026 | API : les cours sont relevés chaque minute par cron, au lieu de 15 secondes ; un cours par heure est gardé après 2 jours, un par jour après 100 jours. |
| 28/12/2026 | API : une crypto est suivie si elle a un identifiant chez le fournisseur de cours ; sans opération ouverte, elle est affichée comme « suivie seulement ». |
| 28/12/2026 | API : la valeur du portefeuille est calculée par l'API dans la devise demandée, avec l'équivalent dans la devise du pays ; un solde sans cours est signalé, jamais estimé. |
| 28/12/2026 | API : fichiers dans un dossier privé, chiffrés (AES-256-GCM) avec une clé dérivée par fichier ; aucune adresse publique, lecture par l'API seulement (D5). |
| 28/12/2026 | API : une photo d'identité est envoyée seule, puis rattachée à la demande ; sans demande, elle est effacée après 24 heures. |
| 28/12/2026 | API : une identité n'est validée que si tous les contrôles sont cochés ; chaque lecture d'une pièce par l'équipe est inscrite dans le journal d'audit. |
| 28/12/2026 | Base : pays d'émission du document ajouté à `verificationsIdentite`. |
| 28/12/2026 | Mobile : une photo d'identité est réduite, débarrassée de son lieu et de sa date, puis effacée du téléphone après l'envoi ; le selfie se prend seulement dans l'application. |
| 28/12/2026 | API : une opération se crée avec les montants que le client a vus ; s'ils ont changé, elle est refusée. Les frais et le cours sont figés à la création. |
| 28/12/2026 | API : les plafonds par jour portent sur les 24 dernières heures. |
| 28/12/2026 | API : un numéro Mobile Money est confirmé par email en attendant un fournisseur de SMS ; il reste signalé comme non vérifié. |
| 28/12/2026 | API : un paiement Mobile Money ou un TXID ne termine qu'une seule opération ; un ordre n'a qu'un responsable dans l'équipe, sauf reprise explicite. |
| 28/12/2026 | API : le montant d'un retrait est bloqué dès la demande et rendu si elle expire, est annulée ou rejetée ; la seconde validation revient au Super administrateur au-dessus du seuil. |
| 02/01/2027 | Web : les montants d'une opération sont relus chaque minute tant que la personne est présente ; un relevé automatique ne prolonge pas la session d'un poste abandonné. |
| 02/01/2027 | Web : après une coupure, un nouvel essai garde la même clé d'idempotence, même si le cours a changé entre-temps. |
| 02/01/2027 | Web : un ordre se traite après une prise en charge ; le numéro complet du client n'est montré qu'au membre qui en est responsable. |
| 02/01/2027 | Mobile : une opération en cours est relue toutes les 30 secondes ; la confirmation d'une demande s'affiche une fois, puis laisse place au suivi. |
| 02/01/2027 | Mobile : « Envoyer » va à un autre client par son email, « Retirer » va vers une adresse crypto ; le transfert vers un compte Mobile Money étranger des maquettes n'est pas proposé. |
| 02/01/2027 | API : le texte d'un message en attente est gardé chiffré, puis effacé dès l'envoi ; un code arrivé trop tard n'est jamais renvoyé. |
| 02/01/2027 | API : les annonces d'opérations dans l'application et les alertes de sécurité ne peuvent pas être coupées ; les annonces commerciales sont coupées par défaut. |
| 02/01/2027 | API : une notification de téléphone part seulement vers un appareil dont la session est ouverte ; un jeton ne sert qu'à un compte. |
| 02/01/2027 | API : dans une demande d'assistance, le client ne voit ni le nom du membre ni les notes internes ; un nouveau message rouvre une demande résolue. |
| 02/01/2027 | API : un remboursement est proposé par un membre, puis validé et payé par une autre personne ; un ajustement de solde s'applique dès son approbation, sans jamais rendre un solde négatif. |
| 02/01/2027 | API : un remboursement Mobile Money se fait en USD, sur un compte enregistré par le client ; l'argent reçu en trop entre au registre puis en ressort. |
| 02/01/2027 | API : une journée de rapprochement est celle du compte marchand, à son heure locale ; un litige ouvert depuis un écart ne dispense pas de l'expliquer avant la clôture. |
| 02/01/2027 | API : les tests tournent dans un autre fuseau qu'UTC, pour révéler une date mal convertie. |

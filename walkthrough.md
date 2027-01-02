# walkthrough.md : suivi du projet Congo Exchange

Journal de progression et guide de suivi. Il décrit l'état réel du dépôt : une fonctionnalité n'y figure comme terminée que si elle est implémentée et vérifiée. Il est mis à jour à chaque intervention significative.

Dernière mise à jour : 2 janvier 2027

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

### Socle de l'API (phase 1.1)

| Élément | Vérification exécutée le 27 décembre 2026 |
| --- | --- |
| Lint, types, `docs:check`, build | Réussis |
| Tests | 28 unitaires et 10 d'intégration réussis |
| Migration initiale | Structure (tables, colonnes, index, clés, contraintes, déclencheurs, vues) identique au SQL de référence ; montée, descente et remontée réussies |
| Données de référence | Identiques au SQL de référence |
| API compilée | `/health/ready` et `/api/docs` contrôlés sur l'API démarrée |

Ces vérifications ont utilisé une instance MySQL 8.0.43 temporaire. La base locale `congoexchange` (MySQL 8.0.43) a ensuite été migrée et remplie avec les données de référence ; `/health/ready` répond sur cette base. La CI (`.github/workflows/api.yml`) réussit sur GitHub avec Node.js 22 et 24.

### Comptes, équipe et audit, côté API (phase 2)

| Élément | Vérification exécutée le 27 décembre 2026 |
| --- | --- |
| Lint, types, `docs:check`, build | Réussis |
| Tests | 58 unitaires et 62 d'intégration réussis, sur MySQL 8.0.43 temporaire |
| Parcours client | Inscription, code, connexion, nouvel appareil, blocage, mot de passe oublié (web et mobile), sessions, application d'authentification, codes de secours |
| Équipe | Invitation, première connexion, validation en deux étapes, rôles, suspension, dernier Super administrateur protégé |
| Accès | Chaque route privée refuse une requête sans session (401) ; sans permission, réponse 403 |
| Jetons | Absents des réponses au navigateur, cookies `httpOnly` ; ancien jeton réutilisé : session fermée |
| Audit | Chaîne vérifiée après 10 écritures simultanées ; une entrée falsifiée est détectée |
| API compilée | Migrations, création du premier Super administrateur et réponses contrôlées sur une base temporaire |

Écarts à signaler avec les maquettes :

- L'inscription mobile n'a pas de champs prénom et nom, que la base et le web exigent (ajoutés depuis).
- « Recevoir le code par SMS » attend le choix d'un fournisseur (D6).
- Le message d'erreur de connexion montre 4 essais restants alors que le paramètre en autorise 3.
- La ville d'une session n'est pas connue, faute de géolocalisation.
- L'export du journal d'audit n'est pas développé.

### Configuration et référentiels, côté API (phase 3)

| Élément | Vérification exécutée le 27 décembre 2026 |
| --- | --- |
| Lint, types, `docs:check`, build | Réussis |
| Tests | 85 unitaires et 91 d'intégration réussis, sur MySQL 8.0.43 temporaire |
| Migration | Structure et données identiques au SQL de référence ; montée, descente et remontée réussies |
| Paramètres | 50 clés, toutes avec une règle de saisie, un écran et une valeur de référence valide (contrôlé par un test) |
| Quatre yeux | Le demandeur ne peut pas approuver (API et contrainte de la base) ; trois approbations simultanées n'appliquent la demande qu'une fois |
| Permissions | Chaque réglage exige la permission de son écran ; numéros marchands et adresses de réserve masqués sans la permission de voir les réserves |
| Traçabilité | Demande, application, approbation, refus et annulation dans le journal d'audit, chaîne vérifiée |

Écarts à signaler avec les maquettes :

- « Règles et limites » et « Pays et opérateurs » n'ont pas de champ pour le motif, obligatoire dans la base et affiché dans « Modifications » : il sera demandé à l'envoi.
- « Devises d'affichage » d'un pays est en lecture seule : la base ne garde que la devise locale, à laquelle s'ajoute le dollar.
- « Modifier » un numéro marchand ou « Changer » une adresse de réserve crée une nouvelle ligne et désactive l'ancienne, pour que les anciennes opérations gardent le bon numéro.
- L'adresse de réserve doit être déclarée testée avant d'être activée : la maquette le dit, sans montrer le bouton.
- La date d'effet choisie n'est pas proposée : une modification s'applique dès son approbation, comme sur la maquette.
- « Source des cours crypto » n'est pas un réglage tant que le fournisseur n'est pas choisi (D6).

### Socle du web (phase 1.2)

| Élément | Vérification exécutée le 27 décembre 2026 |
| --- | --- |
| Lint, types, build autonome | Réussis (Node.js 26 en local) |
| Tests unitaires | 23 réussis |
| Parcours et accessibilité (WCAG AA) | 56 réussis sur 390, 768 et 1440 px, en clair et en sombre ; 1 ignoré (bouton de thème, absent de la barre mobile) |
| Gabarits | Comparés visuellement aux maquettes, 3 formats et 2 thèmes |
| Types de l'API | Générés depuis l'API démarrée |

La CI (`.github/workflows/web.yml`) réussit sur GitHub : contrôles sur Node.js 22 et 24, parcours dans le navigateur sur Node.js 24.

Écarts assumés avec les maquettes, faute de données réelles : pas de pastille de notification ni de compteur, pas de sélecteur de devise, pas d'initiales ni de carte de profil, pas de nombre de pays ni de bouton WhatsApp. Le bandeau d'accueil n'a pas encore l'image du téléphone (phase 8). L'étiquette « Annulé » utilise `text2` pour respecter le contraste AA.

### Comptes, équipe et audit, côté web (phase 2)

| Élément | Vérification exécutée le 27 décembre 2026 |
| --- | --- |
| Lint, types, build autonome | Réussis (Node.js 26 en local) |
| Tests unitaires | 51 réussis |
| Parcours réels, avec l'API et une base MySQL 8.0.43 temporaire | 11 réussis : inscription, code, nouvel appareil, mot de passe, application d'authentification, code de secours, lien de réinitialisation à usage unique, session fermée ailleurs ; invitation, rôle, suspension, audit, profil |
| Parcours simulés et accessibilité (WCAG AA) | 170 réussis sur 390, 768 et 1440 px, en clair et en sombre |
| Accès | Un agent reçoit un refus 403 sur l'audit et l'équipe, et un écran d'explication |
| Jetons | Absents du JavaScript, du stockage et des cookies lisibles ; cookies `httpOnly` contrôlés |
| Interface | Écrans du back-office comparés aux maquettes (1440 px en clair, 390 px en sombre) |

La CI (`.github/workflows/web.yml`) réussit sur GitHub, y compris la nouvelle étape « bout-en-bout » qui démarre l'API et MySQL.

Écarts avec les maquettes, à valider :

- Connexion : pas d'onglet « Téléphone » (l'API n'accepte que l'email) ni de case « Rester connecté » (contraire à la déconnexion après inactivité).
- Ajoutés sans maquette dédiée : étape « Mot de passe » de l'inscription, saisie d'un code de secours, bouton « Vérifier l'intégrité » du journal.
- Profil client : informations en lecture seule et sans comptes Mobile Money, faute de routes dans l'API ; biométrie indiquée comme réglage de l'application mobile.
- Rôles : la matrice montre les 41 permissions de l'API, contre 16 lignes dans la maquette.
- Notifications de l'équipe : un réglage par canal, au lieu d'un seul interrupteur par type.
- Journal d'audit : pas d'export, date complète sur chaque ligne.

### Configuration et référentiels, côté web (phase 3)

| Élément | Vérification exécutée le 27 décembre 2026 |
| --- | --- |
| Lint, types, build autonome | Réussis (Node.js 26 en local) |
| Tests unitaires | 64 réussis |
| Parcours réels, avec l'API et une base MySQL 8.0.43 temporaire | 14 réussis : les 11 de la phase 2, puis une demande sensible approuvée par une autre personne et restaurée, la maintenance annoncée sur le site, un message d'essai envoyé |
| Parcours simulés et accessibilité (WCAG AA) | 245 réussis sur 390, 768 et 1440 px, en clair et en sombre ; 1 sans objet sur mobile |
| Quatre yeux | Une demande de Finance ne change rien tant qu'un Super administrateur ne l'a pas approuvée ; le demandeur ne voit pas le bouton « Approuver » |
| Interface | 9 écrans comparés aux maquettes (1440, 768 et 390 px, clair et sombre) |

La CI de l'API et celle du web réussissent sur GitHub (commit `7809e90`).

Écrans : taux et frais, règles et limites, pays et opérateurs, cryptos et réseaux, paramètres généraux, modèles de messages, modifications, moyens de paiement, version de l'application. Un bandeau annonce la maintenance prévue ou en cours sur le site public, à la connexion et dans l'espace client.

Écarts avec les maquettes, à valider, en plus de ceux de l'API :

- Bandeaux de maintenance : aucune maquette web ; ils reprennent le composant d'alerte du design system.
- Frais de dépôt : la maquette en montre un, la base n'a pas de paramètre ; l'écran affiche « À définir » (D17).
- Moyens de paiement : pas de soldes, qui viendront avec le registre (phase 4).
- « Versions des apps » se limite au réglage de la mise à jour ; les statistiques viendront avec la supervision (phase 9).
- Paramètres généraux : les réglages des comptes, des fichiers et des exports s'ajoutent à ceux de la maquette.
- Ajoutés sans maquette dédiée : « Ajouter un réseau », « J'ai testé cette adresse », aperçu des instructions de paiement, feuille de modification sur mobile.

### Socle du mobile (phase 1.3, en cours)

| Élément | Vérification exécutée le 27 décembre 2026 |
| --- | --- |
| Lint, types, diagnostic Expo (20 contrôles) | Réussis |
| Tests | 15 réussis : navigation, feuille « Échanger », hors connexion, thème, langue, liens incorrects, configuration, client d'API |
| JavaScript d'Android et d'iOS | Compilé (`npm run bundle`) |
| Build EAS `preview` Android | Réussi en 20 minutes (APK, version 1.0.0, build 1) |
| Essai sur un téléphone Android | Réussi, confirmé par le propriétaire : démarrage, navigation, feuille « Échanger », thème, langue, mode hors connexion |
| Interface | Comparée aux maquettes dans un navigateur, 412 x 915, clair et sombre |

Non vérifié : aucun build iOS, aucun démarrage sur un iPhone ou un simulateur iOS. La CI (`.github/workflows/mobile.yml`) réussit sur GitHub avec Node.js 24.

Écarts assumés avec les maquettes : les onglets ont un titre à la place de leur contenu à venir ; l'écran Profil ne propose que « Apparence et langue », sans la partie « Affichage » ni la mention de l'enregistrement dans le compte.

### Comptes clients, côté mobile (phase 2)

| Élément | Vérification exécutée le 27 décembre 2026 |
| --- | --- |
| Lint, types, tokens | Réussis |
| Tests | 55 réussis : sessions et jetons, inactivité, biométrie, inscription, connexion, profil, sécurité, navigation |
| JavaScript d'Android et d'iOS | Compilé (`npm run bundle`) |
| Parcours réels, dans un navigateur, avec l'API et une base MySQL 8.0.43 temporaire | Réussi en clair et en sombre : inscription, code, profil, mot de passe, application d'authentification, code de secours, mot de passe oublié, blocage |
| Interface | Comparée aux maquettes dans un navigateur, 412 x 915, clair et sombre |
| Build EAS `development` Android | Réussi en 19 minutes (APK, version 1.0.0, build 1) |
| Essai sur un téléphone Android, avec l'API locale | Réussi, confirmé par le propriétaire |

Non vérifié : aucun build ni essai sur iOS. La CI (`.github/workflows/mobile.yml`) réussit sur GitHub.

Défaut trouvé et corrigé dans l'API pendant ces essais : deux clients qui s'inscrivaient au même moment pouvaient recevoir une erreur 500 (interblocage MySQL, 9 inscriptions sur 12 dans le test). Les transactions sont en `READ COMMITTED` et un test simultané le contrôle.

Écarts avec les maquettes, à valider :

- Inscription : champs prénom et nom ajoutés ; « Conditions générales » et « Politique de confidentialité » ne sont pas encore des liens (contenus de la phase 8).
- Connexion : « Se souvenir de moi » garde seulement l'adresse email. Étapes du code de l'application et du code de secours ajoutées.
- Pas de code par SMS (D6).
- Sécurité : lignes « Application d'authentification », « Codes de secours » et « Déverrouillage biométrique » ajoutées. Pas de QR code, qu'un téléphone ne peut pas scanner sur son propre écran : un bouton ouvre l'application et la clé se copie.
- Profil : les rubriques des modules à venir sont absentes, et les informations sont en lecture seule.
- Les noms de pays viennent de l'API, en français seulement.

### Configuration, côté mobile (phase 3)

| Élément | Vérification exécutée le 28 décembre 2026 |
| --- | --- |
| Lint, types, tokens | Réussis |
| Tests | 78 réussis, dont 23 pour la configuration : versions, maintenance prévue ou en cours, blocage, reprise |
| JavaScript d'Android et d'iOS | Compilé (`npm run bundle`) |
| Version minimale | Une version inférieure est bloquée, même sans connexion au compte ou application verrouillée ; aucune action ne permet de passer |
| Interface | 4 écrans comparés aux maquettes dans un navigateur, 412 x 915, clair et sombre, avec une API simulée |

L'application lit la configuration au lancement, puis toutes les 5 minutes et au retour au premier plan ; chaque minute pendant une maintenance. Sans réponse de l'API, elle s'ouvre normalement. Pendant une maintenance, le compte reste consultable et la feuille « Échanger » est désactivée ; l'API ne refuse pas encore les opérations (phase 6).

La CI (`.github/workflows/mobile.yml`) réussit sur GitHub (commit `b33e3fe`).

Non vérifié : ces écrans sur un téléphone, et le bouton « Mettre à jour » vers Google Play, où l'application n'est pas encore publiée.

Écarts avec les maquettes, à valider :

- La feuille « Nouvelle version » montre le message réglé dans le back-office, avec le numéro dans le titre. Les nouveautés viennent des notes de la version, une par ligne, avec la même icône.
- La nouvelle version est proposée une seule fois par version, sur l'accueil.
- Le message de maintenance du back-office remplace « Nous améliorons Congo Exchange. » ; l'heure de reprise n'est affichée que si elle est réglée et à venir.
- Ajoutés sans maquette dédiée : bandeau de maintenance sur la connexion et les quatre onglets.
- iOS : l'adresse de l'App Store n'est connue qu'à la création de l'application ; en attendant, l'écran de blocage propose l'assistance.
- Les messages saisis dans le back-office n'existent qu'en une langue.

### Registre, cours, marchés et portefeuille, côté API (phase 4)

| Élément | Vérification exécutée le 28 décembre 2026 |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run docs:check`, `npm run build` | Réussis |
| `npm test` | 213 tests réussis sur MySQL 8.0 |
| Tâches planifiées, version compilée | `cours.actualiser`, `cours.alleger` et `registre.verifierSoldes` réussies sur une base de test ; 6 cours réels relevés auprès du fournisseur proposé |
| Registre | Mouvement déséquilibré, nul, négatif ou trop précis refusé ; solde insuffisant refusé sans rien écrire ; 10 dépenses simultanées du même solde : seules les 3 possibles passent |
| Contrôle nocturne | Repère un solde modifié à la main, un compte client négatif et une transaction déséquilibrée |
| Cours | Réponse réelle du fournisseur proposé comparée au format attendu ; panne, cours absent et prix nul testés |
| Migration | Structure et données identiques au SQL de référence ; montée, descente et remontée réussies |

Routes : `/v1/marches` (liste, détail, historique), `/v1/favoris`, `/v1/portefeuille`, `/v1/operations` (activité et détail), `/v1/compte/preferences`. Commande : `npm run tache -- <code>`, à lancer par cron en production (voir `apps/api/README.md`).

Défauts trouvés et corrigés pendant ces essais :

- La clé unique de `comptesRegistre` laissait créer deux fois le même compte, car MySQL accepte plusieurs lignes dont une colonne est vide. Elle est remplacée.
- Deux premières écritures simultanées sur un même compte s'interbloquaient. L'ouverture d'un compte se fait maintenant une à la fois.

Pas encore fait :

- Aucun cours n'est relevé tant que `COURS_FOURNISSEUR` n'est pas renseigné (D6). Les graphiques se remplissent avec le temps : aucun historique antérieur n'est importé.
- Adresses de dépôt personnelles : leur création dépend du fournisseur Tron et de la garde des clés privées (D6).
- Aucune opération ne peut être créée avant la phase 6 : l'activité d'un client est vide.
- Reçu à télécharger, export de l'activité et texte « À propos » d'une crypto : présents dans les maquettes, sans route pour l'instant.
- Un envoi n'apparaît que chez l'expéditeur ; son affichage chez le destinataire vient avec l'envoi (phase 6).

### Registre, cours, marchés et portefeuille, côté web (phase 4)

| Élément | Vérification exécutée le 28 décembre 2026 |
| --- | --- |
| Lint, types, tokens, build | Réussis |
| Tests unitaires | 69 réussis, dont l'écriture des montants, des prix et des variations |
| Parcours dans un navigateur, API simulée | 320 parcours joués aux formats 390, 768 et 1440 ; accessibilité contrôlée dans les deux thèmes |
| Interface | Comparée aux maquettes : 1440 et 390 en clair, 768 en sombre |

La CI (`.github/workflows/web.yml`) réussit sur GitHub (commit `b4212bd`), y compris les parcours contre la véritable API et une base MySQL.

Écrans : tableau de bord (solde estimé, achat en attente, marchés, actifs, activité récente, premiers pas d'un nouveau client), marchés avec favoris, détail d'une crypto avec graphique, portefeuille, activité avec filtres et recherche, détail d'une opération. Dans le back-office, l'identifiant d'une crypto chez le fournisseur de cours se règle dans « Cryptos et réseaux ».

Un parcours échouait une fois sur douze : le test quittait la liste avant l'ouverture du détail. L'attente est corrigée dans le test, puis rejouée 20 fois.

Écarts avec les maquettes, à valider :

- La devise se choisit sur le solde, pas dans la barre du haut. Les prix des marchés restent en dollars.
- « sur 24 h » remplace « aujourd'hui » : c'est ce que l'API calcule.
- Détail d'une crypto : le prix, les frais et les boutons remplacent le formulaire d'achat (phase 6) ; pas de texte « À propos » (phase 8).
- Activité : toutes les dates par défaut au lieu de 30 jours, 10 opérations par page ; pas d'export ni de reçu à télécharger.
- « Payer » ouvre le détail de l'achat, en attendant l'écran de paiement (phase 6).
- Pas de réseau sur les actifs : un solde n'est pas rattaché à un réseau.
- L'aide par WhatsApp n'apparaît que si un numéro est réglé dans le back-office.
- Les liens vers les écrans des phases 5 à 8 mènent encore à la page 404.

### Cours, marchés et portefeuille, côté mobile (phase 4)

| Élément | Vérification exécutée le 28 décembre 2026 |
| --- | --- |
| Lint, types, tokens | Réussis |
| Tests | 122 réussis, dont 44 pour cette phase : montants, filtres, solde caché, devise, favoris, activité, détail, hors connexion |
| JavaScript d'Android et d'iOS | Compilé (`npm run bundle`) |
| Interface | 17 écrans et états comparés aux maquettes dans un navigateur, 412 x 915, clair et sombre, avec une API simulée |

Écrans : accueil (solde, achat en attente, marchés, premiers pas), marchés avec recherche, détail d'une crypto, portefeuille, détail d'un actif, activité avec filtres et recherche, détail d'une opération. Tirer un onglet vers le bas relit ses données. Hors connexion, les dernières données lues restent affichées avec leur heure et les opérations sont désactivées ; elles ne sont pas gardées après la fermeture de l'application.

La CI (`.github/workflows/mobile.yml`) réussit sur GitHub (commit `fee9afa`). Non vérifié : ces écrans sur un téléphone.

Écarts avec les maquettes, à valider :

- « sur 24 h » remplace « aujourd'hui ». Le détail d'une crypto ou d'un actif ne donne pas l'équivalent en monnaie locale ; seule la valeur totale l'a.
- Activité : toutes les dates par défaut au lieu de 30 jours ; pas de période personnalisée ; le bouton des filtres est au début de la rangée, pour rester visible ; la barre du bas n'est pas affichée sur cet écran.
- « Commissions » s'appelle « Gains de parrainage », comme ailleurs dans l'application.
- Détail d'un actif : le cours remplace le réseau, car un solde n'est pas rattaché à un réseau. Seules les cryptos détenues sont listées.
- Détail d'une opération : les étapes reprennent les statuts de la base ; la référence du paiement et le délai estimé viendront avec la phase 6.
- Premiers pas : la durée « 2 minutes » de la vérification n'est pas annoncée, faute de valeur confirmée.
- Portefeuille vide : l'illustration est celle des autres écrans vides de l'application.
- XRP et Dogecoin n'ont pas de dessin : leur initiale est affichée.
- « Payer » ouvre le détail de l'achat, en attendant l'écran de paiement (phase 6). Notifications et parrainage affichent « en cours de construction », et la cloche n'a pas de point rouge.

### Vérification d'identité, fichiers et fiche client, côté API (phase 5)

| Élément | Vérification exécutée le 28 décembre 2026 |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run docs:check`, `npm run build` | Réussis |
| `npm test` | 253 réussis (113 unitaires, 140 d'intégration) sur MySQL 8.0 |
| Fichiers | Contenus chiffrés sur le disque ; deux contenus échangés sont refusés à la lecture ; chemins hors du dossier refusés |
| Images | Format reconnu par le contenu (JPG ou PNG) ; taille maximale lue dans les paramètres ; 6 images sans demande au plus par client, effacées après 24 heures |
| Demande | Deux envois simultanés n'en créent qu'une ; images d'un autre client, inversées ou expirées refusées |
| Décision | Deux décisions simultanées : une seule passe ; le niveau du client change, donc ses plafonds ; email envoyé |
| Accès | Lecture d'une pièce réservée aux rôles autorisés, sans mise en cache, inscrite dans le journal d'audit |
| Clients | Liste, filtres, fiche, connexions, notes ; une suspension ferme aussitôt les sessions |
| Migration | Structure et données identiques au SQL de référence ; montée, descente et remontée réussies |

Routes : `/v1/identite` (état, images, demande) pour le client ; `/v1/verifications-identite` et `/v1/clients` pour l'équipe.

Choix à confirmer :

- Les fichiers sont dans un dossier privé du serveur (D5), réglé par `STOCKAGE_DOSSIER`. Un stockage objet reste possible sans changer le reste.
- Valider une identité exige que tous les contrôles soient cochés ; la maquette montre le bouton actif avec un contrôle manquant.
- Le délai annoncé (24 h) est un paramètre, `kyc.delaiCibleHeures`. La mention « souvent en 1 h » des maquettes n'est pas reprise, faute de mesure.
- Le nom déclaré est celui du profil : aucune maquette ne le demande. La date de naissance est facultative.

Écarts avec les maquettes et reste à faire :

- Risque d'un client (« Faible ») : aucune règle de calcul connue (D19).
- « Envoyer un message » et « Exporter » viennent avec la phase 7.
- Justificatif de domicile (niveau 2) : l'API l'accepte, mais aucune maquette ne montre cet envoi.
- `kyc.relancer` (relance des demandes incomplètes) n'est pas écrite : le texte et le délai de relance restent à définir.
- Durée de conservation des pièces d'identité à fixer (D18).

La CI (`.github/workflows/api.yml`) réussit sur GitHub (commit `8e07c3a`).

### Vérification d'identité et fiche client, côté web (phase 5)

| Élément | Vérification exécutée le 28 décembre 2026 |
| --- | --- |
| Lint, types, tokens, build | Réussis |
| Tests unitaires | 73 réussis |
| Parcours dans un navigateur, API simulée | 386 réussis aux formats 390, 768 et 1440, 1 sans objet sur mobile ; accessibilité contrôlée dans les deux thèmes. 7 d'entre eux ont été rejoués : 6 après un build fait sans la galerie des composants, 1 après un délai dépassé |
| Parcours contre la véritable API et une base MySQL vide | 16 réussis : un client envoie ses photos, l'équipe les ouvre et valide, le client reçoit l'email |
| Interface | Comparée aux maquettes en clair, à 1440 et 390 |

La CI (`.github/workflows/web.yml`) réussit sur GitHub avec Node.js 22 et 24 (commit `5933786`).

Écrans : vérification d'identité du client (trois étapes, suivi, refus, nouveau document demandé, identité vérifiée) ; dans le back-office, file des vérifications avec son délai moyen, examen des pièces, liste des clients avec filtres et recherche, fiche d'un client (opérations, soldes, identité, connexions, notes internes, suspension). Le menu compte les identités à vérifier.

Écarts avec les maquettes, à valider :

- L'identité ne peut être validée que si tous les contrôles sont cochés. Refuser ou demander un document exige un motif, envoyé au client.
- Le client est prévenu par email ; la maquette annonce une notification, qui viendra avec la phase 7.
- Les étapes « Informations » et « Envoi », l'identité vérifiée et le nouveau document demandé n'ont pas de maquette : ils reprennent les composants existants.
- Dans la file, l'attente passe à l'orange à partir du tiers du délai annoncé, et au rouge au-delà : lecture de la maquette à confirmer.
- La file ne montre que les demandes à traiter ; les demandes traitées se lisent dans la fiche du client.
- Liste des clients : la ligne entière ouvre la fiche, à la place du bouton « ... ».
- Fiche d'un client : les notes internes sont dans leur carte, sans onglet en double ; pas de risque (D19), ni « Envoyer un message » (phase 7) ; les achats et les ventes mènent à leur ordre.
- Pas d'export des clients (phase 7) ; les avatars des clients sont d'une seule couleur.

### Vérification d'identité, côté mobile (phase 5)

| Élément | Vérification exécutée le 28 décembre 2026 |
| --- | --- |
| Lint, types, tokens | Réussis |
| Tests | 132 réussis, dont 10 pour cette phase : envoi complet, passeport, reprise, galerie, photo illisible, demande échouée puis reprise, caméra refusée, refus, identité vérifiée, profil |
| JavaScript d'Android et d'iOS | Compilé (`npm run bundle`) |
| Interface | 9 écrans et états comparés aux maquettes dans un navigateur, 412 x 915, clair et sombre, avec une API et une caméra simulées |

Écrans : présentation, choix du document et de son pays d'émission, photo du recto et du verso (ou de la page du passeport) puis selfie, relecture de chaque photo, suivi de la demande, refus ou nouveau document demandé, identité vérifiée. Le profil et l'accueil montrent une vérification en cours.

Chaque photo est réduite à 2 000 pixels et réécrite en JPEG, ce qui retire le lieu et la date de prise de vue, puis envoyée dès qu'elle est acceptée. Envoyée, reprise ou abandonnée, elle est effacée du téléphone. Après un échec de la demande, les photos déjà reçues ne repartent pas.

Non vérifié : la vraie caméra et la galerie sur un téléphone. Quatre modules natifs ont été ajoutés (`expo-camera`, `expo-file-system`, `expo-image-manipulator`, `expo-image-picker`) : l'application de développement installée ne les contient pas, il faut un nouveau build.

La CI (`.github/workflows/mobile.yml`) réussit sur GitHub (commit `238b2c7`).

Écarts avec les maquettes, à valider :

- Les promesses « en 2 minutes » et « souvent en 1 h » sont retirées ; le délai affiché est celui du back-office (`kyc.delaiCibleHeures`).
- Le selfie se prend seulement dans l'application, comme l'annonce la présentation : pas de bouton de galerie, ni de lampe.
- La relecture d'une photo, la caméra refusée ou indisponible, le refus et l'identité vérifiée n'ont pas de maquette : ils reprennent les composants existants.
- La consigne « Cadrez toute la carte » devient « Cadrez tout le document », valable aussi pour un passeport ou un permis.

### Opérations, côté API (phase 6)

| Élément | Vérification exécutée le 28 décembre 2026 |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run docs:check`, `npm run build` | Réussis |
| `npm test` | 339 réussis (136 unitaires, 203 d'intégration) sur MySQL 8.0 |
| Calculs, mouvements du registre et transitions de statut | Toutes les lignes, branches et fonctions sont couvertes par les tests unitaires |
| Double soumission | Cinq achats envoyés ensemble avec la même clé n'en créent qu'un ; la même clé avec un autre montant est refusée |
| Frais | Ceux de la création : un changement de réglage ne touche pas un ordre ouvert ; un montant que le client n'a pas vu est refusé |
| Retrait | Une même personne ne peut pas donner les deux validations, même Super administrateur ; au-dessus du seuil, la seconde lui revient |
| Paiement | Un identifiant Mobile Money ou un TXID ne termine qu'un seul ordre, même avec deux validations simultanées |
| Registre | Équilibré et sans solde client négatif à la fin de chaque série de tests ; montant bloqué rendu après une annulation, un rejet ou une expiration |
| Migration | Structure et données identiques au SQL de référence ; montée, descente et remontée réussies |

La CI (`.github/workflows/api.yml`) réussit sur GitHub avec Node.js 22 et 24 (commit `b84e168`).

Routes du client : `/v1/cotations`, `/v1/comptes-mobile-money` et `/v1/operations` (achats, ventes, conversions, envois, retraits, puis paiement, preuve, annulation, code et confirmation). Routes de l'équipe : `/v1/ordres`, `/v1/retraits`, `/v1/envois`. La tâche `ordres.expirer` annule les opérations restées sans réponse du client.

Choix à confirmer :

- Le code qui confirme un numéro Mobile Money est envoyé par email, faute de fournisseur de SMS (D6). Le numéro n'est donc pas marqué comme vérifié : l'équipe contrôle le numéro et le nom à chaque ordre.
- Frais de retrait : le plus élevé entre le pourcentage, le minimum et les frais du réseau (D12).
- Les plafonds par jour portent sur les 24 dernières heures : minuit n'est pas le même dans les 17 pays.
- Un cours plus ancien que `cours.dureeValiditeMinutes` n'est jamais utilisé : l'opération est refusée.
- Nouveau paramètre `ordres.validiteAdresseMinutes` (30 min, valeur des maquettes) : délai pour envoyer les cryptos d'une vente.
- La taille maximale d'une preuve de paiement est celle des photos d'identité (`fichiers.tailleMaxKycMo`).
- Un ordre n'a qu'un responsable dans l'équipe ; un collègue peut le reprendre, et la reprise est inscrite dans le journal d'audit.
- Un envoi reçu apparaît dans l'activité du destinataire, avec le prénom et l'initiale de l'expéditeur ; les maquettes ne le montrent pas.

Écarts avec les maquettes et reste à faire :

- La première validation d'un retrait revient à un agent de validation, comme l'annonce le bandeau de la maquette et la matrice des rôles ; la même maquette montre pourtant le bouton « Valider » à la Finance sur un retrait sans validation.
- Le volume et les frais des transferts du jour sont comptés en USD, car les cryptos envoyées peuvent être différentes ; la maquette les montre en USDT.
- Faute d'accès au réseau Tron (D6), un membre de l'équipe contrôle les confirmations d'une vente et envoie lui-même les cryptos d'un achat externe ou d'un retrait, puis saisit le TXID.
- Les dépôts attendent la création des adresses et la garde des clés privées (D6).
- Un paiement reçu puis rejeté se traite par un litige (phase 7) : l'API ne le rembourse pas encore.

### Opérations, côté web (phase 6)

| Élément | Vérification exécutée le 2 janvier 2027 |
| --- | --- |
| Lint, types, tokens, build | Réussis |
| Tests unitaires | 80 réussis |
| Parcours dans un navigateur, API simulée | 539 réussis aux formats 390, 768 et 1440, dans les deux thèmes, et 1 sans objet sur mobile ; accessibilité et débordements contrôlés |
| Parcours contre la véritable API et une base MySQL vide | 22 réussis : achat, vente, conversion, envoi bloqué puis refusé, retrait avec code et deux validations |
| Double soumission | Un double clic sur « Confirmer » n'envoie qu'une demande et ne crée qu'un ordre ; le bouton reste bloqué jusqu'à l'ouverture du suivi |
| Interface | Comparée aux maquettes en clair, à 1440, 768 et 390 |

La CI (`.github/workflows/web.yml`) réussit sur GitHub avec Node.js 22 et 24 (commit `05702e7`).

Écrans du client : acheter, vendre, convertir, envoyer, retirer, suivi de chaque opération (paiement à déclarer, preuve, compte à rebours, code d'un retrait, annulation), comptes Mobile Money dans le profil. Dans le back-office : file de validation avec filtres, détail et traitement d'un ordre, retraits et transferts. Le menu compte ce qui attend une action.

Le montant affiché est recalculé par l'API à chaque saisie puis chaque minute ; si le cours change avant la confirmation, l'opération est refusée et le nouveau montant est montré. Après une coupure, le nouvel essai garde la même clé d'idempotence.

Écarts avec les maquettes, à valider :

- Les délais d'envoi écrits dans les maquettes (« 5 à 10 minutes ») ne sont pas affichés : ils ne correspondent à aucun paramètre.
- Pas de lecture de QR code dans le navigateur, pas de « Télécharger le reçu » (à faire), pas de logo au centre du QR code.
- Vente : le client choisit entre son solde et un envoi depuis un autre portefeuille ; les maquettes ne montrent que l'envoi.
- Achat : les cryptos vont par défaut sur le portefeuille Congo Exchange, sinon vers une adresse externe à vérifier. L'étape de confirmation reprend la maquette mobile.
- Un numéro Mobile Money se confirme par email, faute de SMS (D6).
- « J'ai payé » ouvre une feuille pour saisir l'identifiant du paiement et joindre une preuve.
- L'assistance d'une opération mène à WhatsApp, en attendant les tickets (phase 7).
- Back-office : pas de risque (D19) ni de « Montant reçu » et de « Correspondance », qui supposent un accès à l'opérateur ; les paiements déjà utilisés sont signalés à la place.
- Un agent prend d'abord un ordre en charge ; lui seul voit alors le numéro complet du client.
- Le TXID d'un achat externe ou d'un retrait est saisi par l'équipe (D6).
- Le détail d'un retrait ou d'un transfert s'ouvre dans une feuille : il n'a pas de maquette.
- « Signaler un problème » est remplacé par une demande de précision ou un rejet, en attendant les litiges (phase 7) ; pas d'export (phase 7).

### Opérations, côté mobile (phase 6)

| Élément | Vérification exécutée le 2 janvier 2027 |
| --- | --- |
| Lint, types, tokens | Réussis |
| Tests | 166 réussis, dont 34 pour cette phase : chaque parcours, adresse collée ou lue dans un QR code, clé d'idempotence, refus, hors connexion, paiement, annulation, code de retrait, comptes Mobile Money |
| JavaScript d'Android et d'iOS | Compilé (`npm run bundle`) |
| Interface | Comparée aux maquettes en clair et contrôlée en sombre, sur la version web de l'application, à 412 x 915 |
| Parcours contre la véritable API | 8 réussis sur la version web de l'application : connexion, achat avec double appui (un seul ordre créé), achat annulé, vente, conversion, envoi, retrait avec code, ajout d'un numéro Mobile Money |

Écrans : acheter et vendre (montant, adresse ou réception, confirmation), convertir avec aperçu, envoyer à un client, retirer avec code, suivi de chaque opération (paiement, envoi des cryptos avec QR code, compte à rebours, capture, annulation, message de l'équipe), comptes Mobile Money dans le profil. « Déposer » reste en construction (D6).

Une adresse se colle ou se lit dans un QR code avec la caméra. Une opération en cours est relue toutes les 30 secondes. Une demande créée ne peut plus être renvoyée pendant l'ouverture de son suivi. Après une coupure, le nouvel essai garde la même clé d'idempotence.

Non vérifié : tout ce qui précède sur un téléphone. Le QR code affiché demande un module déjà présent (`react-native-svg`), mais la lecture d'un QR code change la configuration native de la caméra : il faut un nouveau build.

Écarts avec les maquettes, à valider :

- « Envoyer » va à un autre client, trouvé par son email : la maquette montre un bénéficiaire Mobile Money dans un autre pays, que l'API ne propose pas. Les textes de la feuille « Échanger » sont corrigés en conséquence, comme celui de « Retirer », qui ne va que vers une adresse crypto.
- Les délais écrits dans les maquettes ne sont pas affichés ; celui d'un retrait vient du back-office (`retraits.delaiAnnonce`).
- Les codes arrivent par email, faute de SMS (D6).
- Vente depuis le solde : deux étapes, sans adresse d'envoi ; les maquettes ne montrent que l'envoi depuis un autre portefeuille.
- Une adresse externe doit être vérifiée en cochant une case avant de payer.
- Pas de logo au centre du QR code, pas de « Télécharger le reçu » (à faire).
- Les comptes Mobile Money, le lecteur de QR code et le message de l'équipe n'ont pas de maquette : ils reprennent les composants existants.

La CI (`.github/workflows/mobile.yml`) réussit sur GitHub avec Node.js 24 (commit `e59a892`).

### Notifications et envois, côté API (phase 7)

| Élément | Vérification exécutée le 2 janvier 2027 |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run docs:check`, `npm run build` | Réussis |
| Tests | 356 réussis (139 unitaires, 217 d'intégration) sur MySQL 8.0 : préférences, langues, pagination, panne du courrier, relance, abandon, téléphone désinstallé |
| Relances | Un email en échec est renvoyé au passage suivant de la tâche ; après 5 essais, il est abandonné et visible dans la file ; un code arrivé trop tard n'est jamais renvoyé |
| Confidentialité | Le texte d'un message en file est chiffré, puis effacé dès l'envoi ; un client ne voit ni ne modifie les notifications d'un autre |
| Migration | Structure et données identiques au SQL de référence ; montée, descente et remontée réussies |

Routes du client : `/v1/notifications` (liste, nombre de non lues, lecture, préférences, téléphone relié). Routes de l'équipe : `/v1/files-messages` (état des files et relance des échecs, permissions de supervision). La tâche `messages.relancer` passe chaque minute.

Événements annoncés : achat payé en vérification, achat, vente, envoi et retrait terminés, envoi reçu, opération refusée ou expirée, précision demandée, nouvelle connexion, mot de passe modifié, décision sur l'identité. Chaque texte se modifie dans les modèles de messages, en français et en anglais.

Choix à confirmer :

- Un client ne peut pas couper les notifications de ses opérations dans l'application, ni les alertes de sécurité dans l'application et par email. Les codes partent toujours par email.
- Attentes entre les essais : 1, 5, 30 puis 120 minutes ; un message abandonné reste relançable 7 jours, puis son texte est effacé (D20).
- Les notifications des téléphones passent par Expo Push, éteint tant que `EXPO_PUSH_ACTIF` n'est pas réglé (D6) ; aucun envoi réel n'a été essayé.

Écarts avec les maquettes et reste à faire :

- La colonne SMS des préférences reste indisponible, faute de fournisseur (D6).
- La maquette mobile propose « Cours des cryptos » et « Lettre d'information », qui n'ont pas de catégorie dans la base (D21).
- La ville d'une nouvelle connexion n'est pas connue, faute de géolocalisation.
- Expo confirme la prise en charge d'une notification, pas sa réception : ses reçus ne sont pas encore lus.

La CI de cette livraison réussit sur Node.js 22 et 24.

### Assistance, côté API (phase 7)

| Élément | Vérification exécutée le 2 janvier 2027 |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run docs:check`, `npm run build` | Réussis |
| `npm test` | 367 réussis (142 unitaires, 225 d'intégration) sur MySQL 8.0 |
| Accès | Une demande, une image ou une opération d'un autre client est introuvable ; sans permission, réponse 403 |
| Notes internes | Absentes des réponses au client, images comprises ; elles ne le préviennent pas |
| Données de référence | Identiques au SQL de référence |

Routes du client : `/v1/tickets` (liste, ouverture, messages, images). Routes de l'équipe : `/v1/support` (file, compteurs, prise en charge, réponse ou note interne, résolution, réponses types). La réponse de l'équipe prévient le client dans l'application et par email ; un message du client rouvre une demande résolue.

Choix à confirmer :

- La première réponse prend la demande en charge ; un collègue peut la reprendre, et la reprise est inscrite dans le journal d'audit.
- Le client voit « équipe » à la place du nom du membre.
- Trois images au plus par message, de la taille maximale des photos d'identité (`fichiers.tailleMaxKycMo`).

Reste à faire :

- Les réponses types se lisent, mais aucun écran ne permet de les écrire : les maquettes n'en prévoient pas (D22).
- Les demandes reçues par WhatsApp ou par email ne créent pas de ticket.
- Aucune règle ne ferme une demande résolue depuis longtemps : elle reste ouverte aux réponses.

La CI de cette livraison réussit sur Node.js 22 et 24.

### Litiges, remboursements et ajustements, côté API (phase 7)

| Élément | Vérification exécutée le 2 janvier 2027 |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run docs:check`, `npm run build` | Réussis |
| Tests | 384 réussis (146 unitaires, 238 d'intégration) sur MySQL 8.0 |
| Remboursement | Refusé à l'exécution sans validation de Finance ; deux exécutions simultanées n'en paient qu'une ; un même paiement ne sert pas deux fois |
| Quatre yeux | Celui qui propose un remboursement ou demande un ajustement ne peut ni l'approuver, ni le refuser, ni le payer |
| Registre | Équilibré après chaque remboursement et chaque ajustement ; un débit supérieur au solde est refusé |
| Migration | Structure et données identiques au SQL de référence ; montée, descente et remontée réussies |

Routes de l'équipe : `/v1/litiges` (file, compteurs, ouverture, rattachement, prise en charge, vérifications, preuves, question au client, refus, clôture, remboursement) et `/v1/ajustements` (demande, approbation, refus). Le client est prévenu dans l'application et par email d'une question, d'une décision, d'un remboursement envoyé et d'un changement de son solde.

Choix à confirmer :

- Un litige est ouvert par l'équipe, même quand le client le signale : les maquettes ne prévoient pas d'écran de litige pour le client.
- Un remboursement exige un client rattaché et les trois vérifications de la maquette (D23). Il ne dépasse pas le montant en jeu, quand celui-ci est dans la même unité.
- Un remboursement Mobile Money se fait en USD, comme les ordres, sur un compte enregistré par le client ; un remboursement en crypto va à une adresse saisie par l'équipe.
- Finance peut refuser un remboursement déjà validé, tant qu'il n'est pas payé ; le litige revient alors à l'analyse.
- Le numéro complet du client n'est montré qu'au membre qui peut payer, une fois le remboursement validé. Chaque lecture d'une preuve est inscrite dans le journal d'audit.

Reste à faire :

- L'objectif de 48 h affiché par la maquette n'a pas de paramètre (D23).
- Les frais de l'opérateur sur un remboursement sont attribués à Congo Exchange ou au client, mais leur montant n'est pas enregistré.
- Le justificatif d'un ajustement est prévu dans la base, absent de la maquette : il ne peut pas encore être joint.

La CI de cette livraison réussit sur Node.js 22 et 24.

### Rapprochement des relevés, côté API (phase 7)

| Élément | Vérification exécutée le 2 janvier 2027 |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run docs:check`, `npm run build` | Réussis |
| Tests | 406 réussis (163 unitaires, 243 d'intégration) sur MySQL 8.0, dans un fuseau différent d'UTC |
| Clôture | Refusée tant qu'un écart reste sans explication ou que la journée continue ; une journée clôturée ne change plus |
| Écarts reconnus | Paiement sans ordre, montant différent, ordre validé absent du relevé |
| Migration | Structure et données identiques au SQL de référence ; montée, descente et remontée réussies |

Routes de Finance : `/v1/rapprochements` (relevés, compteurs, import, lignes, export CSV, nouvelle comparaison, explication d'un écart, ouverture d'un litige, clôture). Un ordre validé après l'import est retrouvé par une nouvelle comparaison, faite aussi à la clôture.

Choix à confirmer :

- Le fichier importé suit un modèle CSV, faute d'exemple de relevé d'un opérateur (D24). Une seule ligne fausse refuse tout le fichier, avec son numéro.
- Seules les entrées d'argent sont rapprochées ; les paiements faits aux clients (ventes, remboursements) ne le sont pas (D24).
- Un nouvel import remplace le précédent, sauf si un écart est déjà traité.
- Un écart suivi par un litige reste à expliquer avant la clôture, comme sur la maquette.

### Éléments techniques configurés

- Dépôt Git initialisé, branche `develop`, distant `https://github.com/Akon2020/CongoExchange.git`.
- `.gitignore` (dépendances, builds, secrets, maquettes PNG, références), `.gitattributes` (fins de ligne LF), `.editorconfig`.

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

- 2 janvier 2027, API : sur un serveur qui n'est pas en UTC, les filtres et les chiffres par date (ordres du jour, retards, activité, historique des cours) étaient décalés de quelques heures. Les dates partent maintenant toujours en UTC, et les tests tournent dans un autre fuseau pour le vérifier.
- Tableau des paramètres (`CLAUDE.md`) et annexe A du document de la base : le point était remplacé par une virgule dans les adresses, les numéros de version et les textes (« support@congo-exchange,com », « 1,0,0 »). Seuls les nombres utilisent désormais la virgule décimale.
- La CI de l'API a échoué sur le commit `c48ab44` : selon le fuseau horaire du serveur, le taux de change en vigueur était mal choisi. Corrigé dans `480dd67` ; la CI réussit depuis `7809e90`.

### Problèmes encore présents

- La documentation Word de la base ne décrit pas encore les ajouts des phases 2 à 7 (table `verrous`, colonnes de sécurité, 8 paramètres, colonnes de `modificationsParametres`, de `coursCrypto`, de `cryptomonnaies`, de `verificationsIdentite`, de `envoisMessages`, de `notifications`, de `litiges`, de `remboursements` et de `relevesOperateurs`) ; le schéma SQL est à jour.
- Aucun serveur d'envoi d'emails n'est choisi (D16) : en développement, les emails sont écrits dans `apps/api/tmp/courriels`.
- Maquettes au format Android uniquement ; adaptations iOS à définir (D9).
- `npm audit` signale 7 vulnérabilités modérées dans les dépendances de Sequelize 6 et sequelize-cli (`uuid`, `minimatch`) ; la seule correction proposée est un retour à d'anciennes versions.
- Mobile : `npm audit` signale 29 vulnérabilités (22 modérées, 7 élevées) dans les outils de test et de build et dans l'analyse CSS de `react-native-svg`, que l'application n'utilise pas ; la seule correction proposée est un retour à d'anciennes versions majeures.
- Des fichiers générés par les outils dans `apps/mobile` contredisent la règle d'identité neutre : ils sont exclus de Git sur ce poste. Côté web, leur génération est désactivée dans `next.config.ts`.
- La page 404 du web s'affiche après le chargement du JavaScript ; le statut HTTP 404 est correct.
- Décisions restantes de `CLAUDE.md` (annexe A) en attente, dont la visibilité du dépôt GitHub (D13).
- Les PNG des maquettes ne sont pas dans Git : un espace de partage pour l'équipe reste à choisir.

---

## B. Travail en cours

Phase 7 (notifications, support, litiges et rapprochement) : l'API des notifications, des envois, de l'assistance, des litiges, des remboursements, des ajustements et du rapprochement est écrite et testée ; restent, côté API, les rapports ; ensuite les écrans web et mobile.

Phase 6 (opérations) : l'API, le web et le mobile sont écrits et testés, sauf les dépôts (D6) ; restent l'essai du mobile sur un téléphone et la validation des écarts avec les maquettes.

Phase 5 (vérification d'identité et fichiers) : l'API, le web et le mobile sont écrits et testés ; restent l'essai de la caméra sur un téléphone, la validation des écarts avec les maquettes et les décisions D5, D18 et D19.

Phase 4 (cours, marchés, registre et portefeuille) : l'API, le web et le mobile sont écrits et testés ; restent les adresses de dépôt (D6), le choix du fournisseur de cours (D6), l'essai du mobile sur un téléphone et la validation des écarts avec les maquettes.

Phase 3 (configuration et référentiels) : l'API, le web et le mobile sont écrits et testés ; restent l'essai du mobile sur un téléphone et la validation des écarts avec les maquettes.

Phase 2 (identité, accès et équipe) : l'API, le web et le mobile sont écrits et testés, et le mobile est essayé sur un téléphone Android ; restent l'essai iOS et la validation des écarts avec les maquettes.

Phase 1.3 (mobile) : le code du socle est écrit et testé ; validé sur Android ; restent le build et l'essai iOS. Les phases 1.1 (API) et 1.2 (web) sont terminées. La phase 0 reste ouverte : elle attend les validations de l'annexe A de `CLAUDE.md`.

---

## C. Prochaines étapes

### Phase 0 : décisions et préparation

| Tâche | Prérequis | Résultat attendu |
| --- | --- | --- |
| Valider les décisions restantes | Retour du propriétaire, informations de l'hébergeur | Décisions inscrites dans l'annexe B de `CLAUDE.md` |
| Vérifier l'hébergement cPanel | Accès cPanel | Fiche : version Node.js, SSH, cron, mémoire, AutoSSL, sauvegardes |
| Exporter l'image de partage | Identité v1.0 | Image pour les liens du site public |

### Phase 1 : socles techniques

API et web en place. Pour terminer le mobile (1.3) :

| Tâche | Prérequis | Résultat attendu |
| --- | --- | --- |
| Confirmer l'identifiant `com.congoexchange.app` (D7) | Retour du propriétaire | Décision inscrite dans l'annexe B de `CLAUDE.md` |
| Lancer le build `preview` iOS | Compte Apple Developer | Build réussi |
| Essayer l'application sur iOS | Build iOS, appareil ou simulateur | Navigation, feuille, thème et mode hors connexion contrôlés |

### Phase 2 : identité, accès et équipe

| Tâche | Prérequis | Résultat attendu |
| --- | --- | --- |
| Valider les écarts du web avec les maquettes | Retour du propriétaire | Écarts confirmés ou corrigés |
| Valider les écarts du mobile avec les maquettes | Retour du propriétaire | Écarts confirmés ou corrigés |
| Essayer les comptes sur un iPhone | Compte Apple Developer, build iOS | Stockage sécurisé, Face ID, clavier et parcours contrôlés |

### Phase 3 : configuration et référentiels

| Tâche | Prérequis | Résultat attendu |
| --- | --- | --- |
| Valider les écarts des écrans de configuration avec les maquettes | Retour du propriétaire | Écarts confirmés ou corrigés |
| Décider du frais de dépôt (D17) | Retour du propriétaire | Gratuit, ou nouveau paramètre |
| Essayer les écrans de maintenance et de mise à jour sur un téléphone | Build Android | Écrans, bouton retour et feuille contrôlés |
| Confirmer les valeurs estimées (D12) | Retour du propriétaire | Valeurs corrigées dans le back-office |
| Saisir les taux manquants (GNF, NGN, AOA, DZD, MAD, TND) | Retour de Finance | Un taux par devise |
| Saisir les numéros marchands et l'adresse de réserve TRC20 | Retour du propriétaire | Moyens de paiement en service |

### Phase 4 : cours, marchés, registre et portefeuille

| Tâche | Prérequis | Résultat attendu |
| --- | --- | --- |
| Choisir le fournisseur de cours (D6) | Retour du propriétaire | `COURS_FOURNISSEUR` renseigné, cours relevés chaque minute |
| Valider les écarts du web et du mobile avec les maquettes | Retour du propriétaire | Écarts acceptés ou corrigés |
| Essayer les écrans du mobile sur un téléphone | Build Android de développement | Accueil, marchés, portefeuille et activité contrôlés |
| Adresses de dépôt | D6 : fournisseur Tron et garde des clés | Une adresse par client et par réseau |

### Phase 5 : vérification d'identité et fichiers

| Tâche | Prérequis | Résultat attendu |
| --- | --- | --- |
| Valider les écarts du web et du mobile avec les maquettes | Retour du propriétaire | Écarts acceptés ou corrigés |
| Essayer la vérification d'identité sur un téléphone | Nouveau build Android de développement | Caméra, lampe, galerie et envoi contrôlés |
| Confirmer le stockage des fichiers (D5) | Retour du propriétaire, informations de l'hébergeur | Dossier privé et sauvegardé, ou stockage objet |
| Fixer la conservation des pièces (D18) et la règle de risque (D19) | Retour du propriétaire et du service juridique | Valeurs inscrites dans les paramètres |

### Phase 7 : notifications, support, litiges et rapprochement

| Tâche | Prérequis | Résultat attendu |
| --- | --- | --- |
| API des rapports et de leurs exports | Rapprochement (fait) | Volumes, revenus et exports conformes au registre |
| Écrans web et mobile | API de la phase 7 | Écrans conformes aux maquettes |
| Essayer les notifications des téléphones | Décision D6, nouveau build Android | Notification reçue sur un téléphone |

### Phase 6 : opérations

| Tâche | Prérequis | Résultat attendu |
| --- | --- | --- |
| Valider les écarts du web avec les maquettes | Retour du propriétaire | Écarts acceptés ou corrigés |
| Essayer le mobile sur un téléphone | Nouveau build Android | Caméra, QR code et parcours essayés |
| Valider les écarts du mobile avec les maquettes | Retour du propriétaire | Écarts acceptés ou corrigés |
| Ouvrir les opérations | Taux, comptes marchands et adresse de réserve réels, fournisseur de cours (D6) | Premier achat et première vente d'essai |
| Écrire les dépôts | Décision D6 (adresses et clés privées) | Dépôt détecté et crédité |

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
| 27/12/2026 | Socle de l'API : Express, configuration, migration et données de référence, erreurs, journaux, santé, contrat OpenAPI, tests et CI. |
| 27/12/2026 | Socle du web : Next.js, tokens et thèmes, deux langues, composants de base, quatre gabarits, client d'API typé, tests, accessibilité et CI ; statuts des tokens alignés sur la base. |
| 27/12/2026 | Socle du mobile : Expo, tokens et thèmes, deux langues, composants de base, barre du bas et feuille « Échanger », hors connexion, client d'API typé, icônes, profils EAS, tests et CI ; reste à essayer sur appareil. |
| 27/12/2026 | Projet EAS créé et premier build Android de test réussi. |
| 27/12/2026 | API de la phase 2 : comptes clients, sessions, validation en deux étapes, équipe, permissions, journal d'audit chaîné. |
| 27/12/2026 | Web de la phase 2 : comptes clients, sécurité, connexion de l'équipe, menu selon les permissions, équipe et rôles, mon profil, journal d'audit ; parcours testés contre la véritable API. |
| 27/12/2026 | Mobile de la phase 2 : présentation, inscription, connexion, mot de passe oublié, profil, sécurité, biométrie et verrouillage ; parcours joués contre la véritable API. |
| 27/12/2026 | API : interblocages entre clients simultanés corrigés. |
| 27/12/2026 | Build Android de développement et essai des comptes sur téléphone réussis. |
| 27/12/2026 | API de la phase 3 : réglages publics, demandes de modification avec approbation et restauration, référentiels, moyens de paiement, modèles de messages. |
| 27/12/2026 | API : le taux de change en vigueur ne dépend plus du fuseau horaire du serveur. |
| 27/12/2026 | Web de la phase 3 : écrans de configuration du back-office, moyens de paiement, approbation des modifications, bandeaux de maintenance ; parcours testés contre la véritable API. |
| 28/12/2026 | Mobile de la phase 3 : configuration lue au lancement, écran et bandeaux de maintenance, mise à jour obligatoire ou proposée. |
| 28/12/2026 | API de la phase 4 : registre en partie double et contrôle nocturne, relevé des cours, marchés, favoris, portefeuille estimé, activité, tâches planifiées. |
| 28/12/2026 | Web de la phase 4 : tableau de bord, marchés, détail d'une crypto, portefeuille, activité et détail d'une opération ; identifiant de cours réglable dans le back-office. |
| 28/12/2026 | Mobile de la phase 4 : accueil, marchés, détail d'une crypto, portefeuille, activité et détail d'une opération, états hors connexion. |
| 28/12/2026 | API de la phase 5 : fichiers chiffrés, vérification d'identité (photos, demande, examen, décision), liste et fiche des clients, suspension, notes internes. |
| 28/12/2026 | Web de la phase 5 : vérification d'identité du client, file et examen des identités, liste et fiche des clients, suspension, notes internes. |
| 28/12/2026 | Mobile de la phase 5 : vérification d'identité avec la caméra (document et selfie), relecture, envoi et suivi de la demande. |
| 28/12/2026 | API de la phase 6 : cotations, comptes Mobile Money, achat, vente, conversion, envoi, retrait, file de validation, double validation des retraits, contrôle des envois. |
| 02/01/2027 | Web de la phase 6 : achat, vente, conversion, envoi, retrait, suivi et comptes Mobile Money ; file de validation, retraits et transferts du back-office. |
| 02/01/2027 | Mobile de la phase 6 : achat, vente, conversion, envoi, retrait, suivi, lecture d'adresse par QR code et comptes Mobile Money. |
| 02/01/2027 | API de la phase 7, première partie : centre de notifications, préférences, notifications des téléphones, file d'envoi chiffrée avec relances. |
| 02/01/2027 | API de la phase 7, deuxième partie : demandes d'assistance, réponses de l'équipe, notes internes, images jointes. |
| 02/01/2027 | API de la phase 7, troisième partie : litiges, preuves, remboursements validés par Finance, ajustements de solde à deux personnes. |
| 02/01/2027 | API de la phase 7, quatrième partie : import et rapprochement des relevés Mobile Money, clôture des journées ; dates corrigées hors UTC. |

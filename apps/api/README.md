# apps/api

API de Congo Exchange : seul point d'accès à la base MySQL et aux règles métier, utilisée par `apps/web` et `apps/mobile`.

État : socle technique (phase 1.1), comptes clients, équipe, permissions et journal d'audit (phase 2), configuration et référentiels (phase 3), registre, cours, marchés, portefeuille et activité (phase 4, sans les adresses de dépôt), vérification d'identité, fichiers et fiche client (phase 5), opérations et leur traitement par l'équipe (phase 6, sans les dépôts). Les conventions et la feuille de route sont dans `CLAUDE.md`, à la racine du dépôt.

## Démarrer

Prérequis : Node.js 22.13 ou plus récent, MySQL 8.0.

1. `npm ci`
2. Copier `.env.example` en `.env`, renseigner `BD_UTILISATEUR` et `BD_MOT_DE_PASSE`, puis y copier les secrets affichés par `npm run secrets:generer`.
3. `npm run build`, puis `npm run db:migrate` et `npm run db:seed` sur une base vide, créée en `utf8mb4_unicode_ci`. Si la journalisation binaire de MySQL est active, le compte des migrations doit avoir le droit `SUPER`, ou le serveur l'option `log_bin_trust_function_creators`, pour créer les déclencheurs.
4. `npm run dev` : API sur `http://localhost:4000`, Swagger UI sur `/api/docs`.
5. Premier accès au back-office : `npm run equipe:creer-super-admin -- --email=adresse --nom="Prénom Nom"` affiche un lien d'activation. La commande est refusée dès que l'équipe a un Super administrateur.

Sans `SMTP_HOTE`, les emails (codes, liens) sont écrits dans `tmp/courriels` au lieu d'être envoyés.

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Démarre l'API et la relance à chaque modification |
| `npm run build`, `npm start` | Compile dans `dist/`, puis démarre la version compilée |
| `npm run lint`, `npm run typecheck` | Contrôle le style et les types |
| `npm test` | Tous les tests ; `test:unitaires` ne demande pas de base de données |
| `npm run docs:check` | Vérifie que chaque route est documentée, et inversement |
| `npm run db:migrate`, `npm run db:seed` | Applique les migrations et les données de référence compilées (après `npm run build`) |
| `npm run tache -- <code>` | Lance une tâche planifiée (après `npm run build`) |
| `npm run secrets:generer` | Affiche trois secrets neufs pour `.env` ou cPanel |
| `npm run equipe:creer-super-admin` | Invite le premier Super administrateur (après `npm run build`) |
| `npm run db:migrate:undo`, `npm run db:seed:undo:all` | Annule (refusé en production pour le schéma initial et les données de référence) |

## Tests d'intégration

Ils lisent `.env.test` ou les variables d'environnement. `BD_NOM` doit contenir « test » : les bases dont le nom commence par `<BD_NOM>_` sont supprimées et recréées à chaque lancement, et le compte MySQL doit pouvoir créer des bases. Ils comparent le résultat des migrations au schéma de référence `docs/base-de-donnees/congo-exchange-base-de-donnees.sql`.

## Tâches planifiées

En production, cron lance `node dist/jobs/lancer.js <code>` depuis le dossier de l'API. Le code de sortie vaut 1 en cas d'échec ; chaque exécution est notée dans `executionsTaches` pendant 30 jours. Deux exécutions de la même tâche ne se chevauchent pas.

| Code | Fréquence | Rôle |
| --- | --- | --- |
| `cours.actualiser` | `* * * * *` | Relève les cours chez le fournisseur choisi par `COURS_FOURNISSEUR` |
| `cours.alleger` | `15 3 * * *` | Garde un cours par heure après 2 jours, un par jour après 100 jours |
| `donnees.effacer` | `0 4 * * *` | Efface les fichiers arrivés à leur date de suppression, dont les photos envoyées sans demande |
| `ordres.expirer` | `* * * * *` | Annule les achats non payés, les ventes sans envoi et les retraits non confirmés après leur délai |
| `registre.verifierSoldes` | `30 3 * * *` | Échoue si un solde ne se retrouve pas à partir des écritures ; ne corrige rien |

Les autres tâches de la table `tachesPlanifiees` arrivent avec leur module. `estActive` à 0 suspend une tâche.

## Registre

Tout mouvement d'argent passe par `ServiceRegistre.enregistrer`, dans la transaction de l'opération : il refuse un mouvement déséquilibré, verrouille les comptes, refuse un solde client négatif et met `soldesComptes` à jour. Un solde vaut les crédits moins les débits : positif sur un compte client, négatif sur un compte de réserve.

## Opérations

Chaque création passe par `ServiceOperations.creer` : la clé d'idempotence, la maintenance et l'état du compte y sont vérifiés, et le client est verrouillé. `transitions.ts` liste les changements de statut permis, `calculs.ts` les frais et les montants, `mouvements.ts` les écritures du registre. Pour ouvrir les opérations, il faut un cours récent, un compte marchand par opérateur et une adresse de réserve par réseau.

## Fichiers

`ServiceFichiers` chiffre chaque contenu avant de l'écrire dans `STOCKAGE_DOSSIER` (`tmp/fichiers` par défaut en développement) et garde sa référence dans `fichiers`. Aucun fichier n'a d'adresse publique : il se lit par une route protégée.

En production, ce dossier est hors de `public_html` et fait partie des sauvegardes. Sans la même `CLE_CHIFFREMENT`, son contenu est illisible : garder cette clé à part, en lieu sûr. Un autre stockage s'ajoute en écrivant l'interface `Stockage` (`src/lib/stockage.ts`).

## Sessions

- Web et back-office : jetons en cookies `httpOnly`, jamais dans la réponse. Toute requête qui modifie des données doit porter `X-Platform` et venir d'une origine de `CORS_ORIGINES`.
- Mobile (`X-Platform: android` ou `ios`) : jetons dans la réponse, envoyés en `Authorization: Bearer`.
- Le jeton d'accès dure 5 minutes et la session est relue à chaque requête : une révocation prend effet aussitôt. Le jeton de rafraîchissement change à chaque usage ; réutiliser un ancien jeton ferme la session.

## Ajouter un module

Créer `src/modules/<nom>/` (`*.routes.ts`, `*.schema.ts`, `*.docs.ts`), puis déclarer son routeur dans `src/modules/index.ts` et sa documentation dans `src/documentation/openapi.ts`. Une route privée utilise une garde de `src/middlewares/authentification.ts` : `client`, `equipe` ou `permission(code, niveau)`.

# Congo Exchange : maquettes de l'application web (Next.js)

Maquettes statiques, même identité visuelle que l'application mobile (Jaune Kivu, Nuit Congo, Figtree, icônes Phosphor, vague tricolore). Aucune ligne de code de production : ces images servent de référence à l'équipe de développement.

## Organisation des fichiers

```
04-ecrans-web/
  {clair|sombre}/
    {bureau|tablette|mobile}/
      01-landing/
      02-clients/
      03-backoffice/
```

| Format | Largeur de conception | Export PNG |
|---|---|---|
| Bureau | 1440 px | x1,5 (2160 px), page entière |
| Tablette | 768 px | x2 (1536 px), page entière |
| Mobile | 390 px | x3 (1170 px), page entière |

Chaque écran existe donc en 6 versions : 3 formats et 2 thèmes. Les PNG sont des captures de page entière : sur mobile, la barre de navigation flottante apparaît au bas de la page.

## Règles de responsivité

| Élément | Bureau (1024 px et plus) | Tablette (768 à 1023 px) | Mobile (moins de 768 px) |
|---|---|---|---|
| Navigation client | Barre latérale de 256 px avec libellés | Barre latérale de 80 px, icônes seules | Barre du bas identique à l'app mobile, bouton central Échanger |
| Navigation back-office | Barre latérale groupée de 264 px | Barre de 76 px, icônes seules | Menu à ouvrir (bouton en haut à gauche), voir écran 22 |
| Recherche | Champ dans la barre du haut | Bouton loupe | Masquée (accessible depuis les pages) |
| Tableaux | Toutes les colonnes | Colonnes secondaires masquées | Remplacés par des listes de cartes |
| Formulaire + récapitulatif | Deux colonnes | Une colonne, récapitulatif sous le formulaire | Une colonne |
| Grilles d'indicateurs | 4 colonnes | 2 colonnes | 2 colonnes compactes |

Points de rupture à reprendre dans Tailwind ou les CSS modules : 768 px et 1024 px.

## Site public (01-landing)

| N° | Écran | N° | Écran |
|---|---|---|---|
| 01 | Accueil | 07 | Conditions générales |
| 02 | Tarifs | 08 | Politique de confidentialité |
| 03 | Pays et opérateurs | 09 | Avertissement sur les risques |
| 04 | À propos | 10 | Bandeau cookies (vue écran) |
| 05 | Contact | 11 | Préférences cookies (vue écran) |
| 06 | Devenir partenaire | | |

L'accueil ne contient ni faux témoignages ni fausses statistiques. Les textes des pages légales et de la page Partenariat sont provisoires : ils se gèrent dans Contenus du site.

## Pages clients (02-clients)

| N° | Écran | N° | Écran |
|---|---|---|---|
| 01 | Connexion | 23 | Profil |
| 02 | Connexion en erreur | 24 | Sécurité |
| 03 | Inscription | 25 | Vérification d'identité |
| 04 | Vérification de l'email | 26 | Vérification en attente |
| 05 | Tableau de bord | 27 | Vérification refusée |
| 06 | Tableau de bord, nouveau client | 28 | Préférences de notifications |
| 07 | Tableau de bord en chargement | 29 | Parrainage |
| 08 | Marchés | 30 | Notifications |
| 09 | Détail d'une crypto | 31 | Assistance |
| 10 | Acheter | 32 | Erreur 404 |
| 11 | Paiement | 33 | Hors connexion |
| 12 | Suivi de l'achat | 34 | Session expirée |
| 13 | Vendre | 35 | Mot de passe oublié |
| 14 | Convertir | 36 | Lien de réinitialisation envoyé |
| 15 | Envoyer à un utilisateur | 37 | Nouveau mot de passe |
| 16 | Portefeuille | 38 | Vente : envoi des USDT |
| 17 | Activité | 39 | Vente : suivi des confirmations |
| 18 | Activité sans résultat | 40 | Retrait : code de confirmation |
| 19 | Détail d'une opération | 41 | Retrait : suivi |
| 20 | Déposer des USDT | 42 | Conversion terminée |
| 21 | Retirer des USDT | 43 | Envoi terminé |
| 22 | Retrait : identité requise | 44 | Données et compte (export, suppression) |
| 45 | Confirmation de suppression | 46 | Compte supprimé |
| 47 | Activer l'application d'authentification | 48 | Codes de secours |
| 49 | Changer de numéro Mobile Money | | |

## Back-office (03-backoffice)

La barre latérale regroupe les sections en 8 groupes repliables et n'affiche que ceux autorisés par le rôle connecté.

| N° | Écran | Rôle affiché |
|---|---|---|
| 01 | Connexion de l'équipe | Tous |
| 02 | Validation en deux étapes | Tous |
| 03 | Tableau de bord | Super administrateur |
| 04 | File de validation | Agent de validation |
| 05 | Détail d'un ordre d'achat | Agent de validation |
| 06 | Rejet d'un ordre avec motif | Agent de validation |
| 07 | Dépôts crypto | Super administrateur |
| 08 | Retraits à double validation | Finance |
| 09 | Utilisateurs | Super administrateur |
| 10 | Fiche client : opérations | Support et conformité |
| 11 | File KYC | Support et conformité |
| 12 | Examen KYC | Support et conformité |
| 13 | Taux et frais | Finance |
| 14 | Moyens de paiement | Super administrateur |
| 15 | Parrainage | Marketing et contenu |
| 16 | Rapports et exports | Finance |
| 17 | Support | Support et conformité |
| 18 | Annonces | Marketing et contenu |
| 19 | Équipe et rôles, matrice des permissions | Super administrateur |
| 20 | Journal d'audit | Auditeur |
| 21 | Accès en lecture seule | Auditeur |
| 22 | Menu mobile (mobile uniquement) | Super administrateur |
| 23 | Transferts entre clients | Super administrateur |
| 24 | Fiche client : soldes et registre | Super administrateur |
| 25 | Fiche client : connexions et appareils | Support et conformité |
| 26 | Validation d'une vente | Agent de validation |
| 27 | Règles et limites | Finance |
| 28 | Pays et opérateurs | Super administrateur |
| 29 | Cryptos et réseaux | Super administrateur |
| 30 | Paramètres généraux | Super administrateur |
| 31 | Contenus du site | Marketing et contenu |
| 32 | Modèles de messages | Marketing et contenu |
| 33 | Modifications et historique (quatre yeux) | Super administrateur |
| 34 | Santé des services | Technique |
| 35 | Métriques API | Technique |
| 36 | Journaux | Technique |
| 37 | Traces | Technique |
| 38 | Erreurs | Technique |
| 39 | Alertes et incidents | Technique |
| 40 | Tâches et files | Technique |
| 41 | Sécurité | Technique |
| 42 | Analytique | Technique |
| 43 | Versions des apps | Technique |
| 44 | Détail d'une entrée d'audit | Auditeur |
| 45 | Litiges et remboursements | Support et conformité |
| 46 | Détail d'un litige et décision de remboursement | Support et conformité |
| 47 | Rapprochement des réserves Mobile Money | Finance |
| 48 | Ajustement de solde (soumis à approbation) | Super administrateur |
| 49 | Inviter un membre | Super administrateur |
| 50 | Rejoindre l'équipe (première connexion) | Nouveau membre |
| 51 | Activation de la validation en deux étapes | Nouveau membre |
| 52 | Mot de passe oublié (équipe) | Tous |
| 53 | Mon profil | Agent de validation |
| 54 | File vide | Agent de validation |
| 55 | Chargement | Agent de validation |
| 56 | Erreur de chargement | Agent de validation |

### Rôles

Sept rôles figurent dans la matrice de l'écran 19 : Super administrateur, Agent de validation, Support et conformité, Finance, Auditeur (lecture seule), Marketing et contenu, et Technique (recommandé : supervision sans accès aux fonds). La personne qui valide un retrait en premier ne peut pas donner la seconde validation, et celle qui demande une modification sensible ne peut pas l'approuver.

### Tout est configurable

Les valeurs qui étaient des hypothèses (frais de conversion et d'envoi, taux XAF, seuils, délais, horaires, identité obligatoire avant retrait, réseaux) sont désormais des réglages du back-office (écrans 13 et 27 à 33). Les valeurs affichées dans les maquettes sont des valeurs par défaut.

## Données de démonstration

- Numéros marchands, adresses, TXID, noms de clients et d'agents : fictifs.
- Captures de pièces d'identité : illustrations neutres, aucune vraie pièce.
- Indicateurs de supervision et d'analytique : chiffres d'illustration.

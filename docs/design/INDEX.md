# Congo Exchange, refonte UI/UX v1.0

Écrans Android 412 x 915 dp, rendus en PNG à x3 (1236 x 2745 px).
Chaque écran existe dans 03-ecrans-mobile/clair et 03-ecrans-mobile/sombre, sous le même nom.

## Contenu

- 00-branding : identité visuelle (palette, typographie, logo, fondations, composants de base)
- 02-design-system : composants et états, interactions, architecture, tokens pour Expo (theme.ts, tokens.json)
- 03-ecrans-mobile : tous les écrans de l'application mobile, par section


## 01-demarrage : Démarrage

- 01-splash.png
- 02-presentation-1-mobile-money.png
- 03-presentation-2-suivi.png
- 04-presentation-3-parrainage.png

## 02-authentification : Authentification

- 01-connexion.png
- 02-connexion-erreur.png
- 03-inscription-compte.png
- 04-inscription-coordonnees.png
- 05-inscription-choix-pays.png
- 06-inscription-erreurs.png
- 07-verification-code.png
- 08-verification-code-erreur.png
- 09-compte-cree.png
- 10-mot-de-passe-oublie.png
- 11-mot-de-passe-code.png
- 12-nouveau-mot-de-passe.png
- 13-mot-de-passe-modifie.png

## 03-accueil : Accueil

- 01-accueil.png
- 02-accueil-chargement.png
- 03-accueil-nouvel-utilisateur.png
- 04-accueil-solde-masque.png
- 05-accueil-hors-connexion.png
- 06-feuille-echanger.png
- 07-feuille-devise.png
- 08-notifications.png
- 09-notifications-vide.png

## 04-marches : Marchés

- 01-marches.png
- 02-marches-chargement.png
- 03-recherche-sans-resultat.png
- 04-detail-crypto.png
- 05-detail-crypto-non-disponible.png

## 05-echanger : Échanger (achat, vente, conversion, transfert)

- 01-achat-montant.png
- 02-achat-montant-erreur.png
- 03-achat-moyen-de-paiement.png
- 04-achat-choix-crypto.png
- 05-achat-adresse.png
- 06-achat-adresse-invalide.png
- 07-achat-confirmation.png
- 08-achat-paiement.png
- 09-achat-annulation.png
- 10-achat-paiement-declare.png
- 11-vente-montant.png
- 12-vente-reception.png
- 13-vente-envoi.png
- 14-vente-declaree.png
- 15-convertir.png
- 16-convertir-confirmation.png
- 17-convertir-terminee.png
- 18-transfert-beneficiaire.png
- 19-transfert-montant.png
- 20-transfert-confirmation.png
- 21-transfert-en-cours.png

## 06-portefeuille : Portefeuille

- 01-portefeuille.png
- 02-portefeuille-vide.png
- 03-activite.png
- 04-activite-filtres.png
- 05-activite-sans-resultat.png
- 06-detail-achat-en-verification.png
- 07-detail-vente-terminee.png
- 08-detail-achat-annule.png
- 09-depot.png
- 10-depot-declaration.png
- 11-depot-declare.png
- 12-retrait-montant.png
- 13-retrait-confirmation.png
- 14-retrait-en-traitement.png
- 15-retrait-identite-requise.png
- 16-detail-actif.png
- 17-retrait-gains-parrainage.png

## 07-profil : Profil, sécurité, identité, parrainage, aide

- 01-profil.png
- 02-deconnexion.png
- 03-informations-personnelles.png
- 04-modifier-telephone.png
- 05-securite.png
- 06-changer-mot-de-passe.png
- 07-apparence-et-langue.png
- 08-preferences-notifications.png
- 09-kyc-introduction.png
- 10-kyc-choix-document.png
- 11-kyc-photo-document.png
- 12-kyc-selfie.png
- 13-kyc-envoye.png
- 14-parrainage.png
- 15-parrainage-aide.png
- 16-parrainage-vide.png
- 17-devenir-partenaire.png
- 18-assistance.png
- 19-a-propos.png
- 20-conditions-generales.png
- 21-donnees-et-compte.png
- 22-telecharger-mes-donnees.png
- 23-supprimer-mon-compte.png
- 24-supprimer-confirmation.png
- 25-compte-supprime.png

## 08-etats-systeme : États système

- 01-hors-connexion.png
- 02-erreur-serveur.png
- 03-session-expiree.png
- 04-compte-bloque.png
- 05-lien-introuvable.png
- 06-erreur-inattendue.png
- 07-operation-echouee.png
- 08-message-succes.png
- 09-message-erreur-reseau.png
- 10-maintenance.png
- 11-maintenance-prevue.png
- 12-mise-a-jour-obligatoire.png
- 13-mise-a-jour-disponible.png

Total : 107 écrans, 214 fichiers PNG.

## Données de démonstration

Les montants reprennent le compte de test (100,00 USDT, 83 filleuls). Taux FC indicatif : 2 400 FC pour 1 USD. Les numéros, adresses, noms de bénéficiaires et frais de conversion (1 %) et de transfert (2 %) sont fictifs et à confirmer par l'équipe.

## Application web (Next.js)

Maquettes de la landing page, des pages clients et du back-office : voir `04-ecrans-web/INDEX.md` (116 écrans : 11 publics, 49 clients, 56 back-office ; formats bureau 1440, tablette 768 et mobile 390, thèmes clair et sombre).

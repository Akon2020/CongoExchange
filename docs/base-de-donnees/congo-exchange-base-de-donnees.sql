-- =============================================================================
-- Congo Exchange : base de données MySQL
-- Version 1.0 du 26 décembre 2026
-- Moteur : MySQL 8.0 ou plus récent, InnoDB, utf8mb4
--
-- Conventions
--   Tables en français, camelCase, au pluriel (operations, comptesMobileMoney).
--   Colonnes en camelCase (idUtilisateur, dateInscription, montantFrais).
--   Clé primaire nommée id + entité au singulier (idUtilisateur), BIGINT UNSIGNED.
--   Les opérations, litiges, tickets et incidents ont aussi une référence publique.
--   Montants crypto en DECIMAL(36,18), montants fiat en DECIMAL(18,2).
--   Dates en DATETIME(3), toujours en UTC.
--
-- Contenu du fichier
--   1. Création de la base
--   2. Tables, par domaine
--   3. Clés étrangères
--   4. Déclencheurs d'ajout seul (registre, audit)
--   5. Vues
--   6. Données de référence (pays, devises, cryptos, rôles, paramètres...)
-- =============================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS congoExchange
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;
USE congoExchange;


-- =============================================================================
-- Référentiels géographiques et monétaires
-- =============================================================================

CREATE TABLE `devises` (
  `idDevise` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `code` CHAR(3) NOT NULL COMMENT 'Code ISO 4217 (USD, CDF, XAF).',
  `nom` VARCHAR(60) NOT NULL COMMENT 'Nom affiché (Dollar américain, Franc congolais).',
  `symbole` VARCHAR(8) NOT NULL COMMENT 'Symbole affiché après le montant ($, FC).',
  `decimales` TINYINT UNSIGNED NOT NULL DEFAULT 2 COMMENT 'Nombre de décimales affichées.',
  `estActive` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Devise proposée à l''affichage.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idDevise`),
  UNIQUE KEY `uqDevisesCode` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Devises fiat utilisées pour les paiements et l''affichage (USD, FC, XAF, XOF...).';

CREATE TABLE `pays` (
  `idPays` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `codeIso2` CHAR(2) NOT NULL COMMENT 'Code ISO 3166-1 alpha-2 en minuscules (cd, cm).',
  `nom` VARCHAR(80) NOT NULL COMMENT 'Nom affiché (Congo (RDC)).',
  `indicatifTelephonique` VARCHAR(6) NOT NULL COMMENT 'Indicatif international (+243).',
  `idDeviseLocale` BIGINT UNSIGNED NOT NULL COMMENT 'Devise locale du pays.',
  `region` ENUM('afriqueCentrale','afriqueOuest','afriqueNord','afriqueAustrale','afriqueEst') NOT NULL COMMENT 'Région, utilisée pour les filtres de la page Pays.',
  `estActif` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Pays visible et utilisable.',
  `inscriptionsOuvertes` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Nouveaux comptes acceptés depuis ce pays.',
  `ordreAffichage` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Ordre dans les listes.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idPays`),
  UNIQUE KEY `uqPaysCodeIso2` (`codeIso2`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Pays servis par Congo Exchange, avec leur indicatif et leur devise locale.';

CREATE TABLE `tauxChange` (
  `idTauxChange` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idDevise` BIGINT UNSIGNED NOT NULL COMMENT 'Devise concernée.',
  `unitesParUsd` DECIMAL(18,6) NOT NULL COMMENT 'Nombre d''unités de la devise pour 1 USD (2400 pour le franc congolais).',
  `source` ENUM('manuel','fournisseur') NOT NULL DEFAULT 'manuel' COMMENT 'Origine du taux.',
  `dateEffet` DATETIME(3) NOT NULL COMMENT 'Date à partir de laquelle le taux s''applique.',
  `idMembreAuteur` BIGINT UNSIGNED NULL COMMENT 'Membre qui a saisi le taux.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idTauxChange`),
  KEY `idxTauxChangeIdDeviseDateEffet` (`idDevise`, `dateEffet`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Historique des taux de change d''une devise contre le dollar. Le taux en vigueur est la ligne la plus récente dont la date d''effet est passée.';

CREATE TABLE `operateursMobileMoney` (
  `idOperateur` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `code` VARCHAR(30) NOT NULL COMMENT 'Code technique (airtel, mpesa, orange).',
  `nom` VARCHAR(60) NOT NULL COMMENT 'Nom affiché.',
  `couleurMarque` CHAR(7) NULL COMMENT 'Couleur de la pastille affichée à la place du logo (#E40000).',
  `logoUrl` VARCHAR(255) NULL COMMENT 'Logo officiel, une fois obtenu.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idOperateur`),
  UNIQUE KEY `uqOperateursMobileMoneyCode` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Catalogue des opérateurs Mobile Money (Airtel Money, M-Pesa, Orange Money...).';

CREATE TABLE `operateursPays` (
  `idOperateurPays` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idPays` BIGINT UNSIGNED NOT NULL COMMENT 'Pays.',
  `idOperateur` BIGINT UNSIGNED NOT NULL COMMENT 'Opérateur.',
  `montantMinimum` DECIMAL(18,2) NULL COMMENT 'Montant minimum d''un paiement, en USD.',
  `montantMaximum` DECIMAL(18,2) NULL COMMENT 'Montant maximum d''un paiement, en USD.',
  `instructionsPaiement` TEXT NULL COMMENT 'Texte des étapes de paiement, avec les variables {{montant}} et {{numero_marchand}}.',
  `estActif` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Opérateur proposé aux clients du pays.',
  `ordreAffichage` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Ordre dans les listes.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idOperateurPays`),
  UNIQUE KEY `uqOperateursPaysIdPaysIdOperateur` (`idPays`, `idOperateur`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Disponibilité d''un opérateur dans un pays, avec ses limites et les instructions de paiement montrées au client.';

CREATE TABLE `comptesMarchands` (
  `idCompteMarchand` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idOperateurPays` BIGINT UNSIGNED NOT NULL COMMENT 'Opérateur et pays du compte.',
  `numero` VARCHAR(20) NOT NULL COMMENT 'Numéro marchand affiché au client.',
  `nomTitulaire` VARCHAR(120) NOT NULL COMMENT 'Nom du titulaire enregistré chez l''opérateur.',
  `seuilAlerte` DECIMAL(18,2) NULL COMMENT 'Solde en dessous duquel une alerte de réserve est envoyée.',
  `estActif` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Compte utilisé pour les nouveaux ordres.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idCompteMarchand`),
  UNIQUE KEY `uqComptesMarchandsIdOperateurPaysNumero` (`idOperateurPays`, `numero`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Comptes marchands Mobile Money de Congo Exchange qui reçoivent les paiements des clients et servent aux paiements sortants.';

-- =============================================================================
-- Cryptomonnaies, réseaux et cours
-- =============================================================================

CREATE TABLE `cryptomonnaies` (
  `idCrypto` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `symbole` VARCHAR(10) NOT NULL COMMENT 'Symbole (USDT, BTC).',
  `nom` VARCHAR(60) NOT NULL COMMENT 'Nom affiché (Tether, Bitcoin).',
  `decimales` TINYINT UNSIGNED NOT NULL DEFAULT 6 COMMENT 'Précision maximale des montants.',
  `achatActif` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Achat possible.',
  `venteActive` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Vente possible.',
  `depotActif` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Dépôt possible.',
  `retraitActif` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Retrait possible.',
  `ordreAffichage` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Ordre dans les listes.',
  `identifiantCours` VARCHAR(60) NULL COMMENT 'Identifiant de la crypto chez le fournisseur de cours. Vide : cours non suivi.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idCrypto`),
  UNIQUE KEY `uqCryptomonnaiesSymbole` (`symbole`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Cryptomonnaies proposées et opérations autorisées pour chacune.';

CREATE TABLE `reseaux` (
  `idReseau` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `code` VARCHAR(20) NOT NULL COMMENT 'Code technique (TRC20, BEP20).',
  `nom` VARCHAR(60) NOT NULL COMMENT 'Nom affiché (Tron (TRC20)).',
  `urlExplorateur` VARCHAR(255) NULL COMMENT 'Modèle d''URL de l''explorateur, avec {txid}.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idReseau`),
  UNIQUE KEY `uqReseauxCode` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Réseaux blockchain (Tron, BNB Smart Chain...).';

CREATE TABLE `cryptoReseaux` (
  `idCryptoReseau` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idCrypto` BIGINT UNSIGNED NOT NULL COMMENT 'Crypto.',
  `idReseau` BIGINT UNSIGNED NOT NULL COMMENT 'Réseau.',
  `adresseContrat` VARCHAR(128) NULL COMMENT 'Adresse du contrat du jeton sur ce réseau.',
  `confirmationsRequises` SMALLINT UNSIGNED NOT NULL COMMENT 'Confirmations avant de créditer un dépôt.',
  `depotMinimum` DECIMAL(36,18) NOT NULL COMMENT 'Dépôt minimum crédité automatiquement.',
  `fraisRetraitReseau` DECIMAL(36,18) NOT NULL COMMENT 'Frais de réseau facturés sur un retrait.',
  `estActif` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Réseau proposé aux clients.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idCryptoReseau`),
  UNIQUE KEY `uqCryptoReseauxIdCryptoIdReseau` (`idCrypto`, `idReseau`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Une crypto sur un réseau donné, avec ses règles de dépôt et de retrait.';

CREATE TABLE `adressesReserve` (
  `idAdresseReserve` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idCryptoReseau` BIGINT UNSIGNED NOT NULL COMMENT 'Crypto et réseau.',
  `adresse` VARCHAR(128) NOT NULL COMMENT 'Adresse publique.',
  `libelle` VARCHAR(80) NOT NULL COMMENT 'Nom interne (réserve principale).',
  `estActive` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Adresse utilisée pour les nouvelles opérations.',
  `dateDerniereVerification` DATETIME(3) NULL COMMENT 'Dernier test d''envoi et de réception réussi.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idAdresseReserve`),
  UNIQUE KEY `uqAdressesReserveAdresse` (`adresse`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Adresses de réserve de la plateforme (portefeuilles de Congo Exchange).';

CREATE TABLE `coursCrypto` (
  `idCours` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idCrypto` BIGINT UNSIGNED NOT NULL COMMENT 'Crypto.',
  `prixUsd` DECIMAL(36,18) NOT NULL COMMENT 'Prix d''une unité en USD.',
  `variation24h` DECIMAL(6,3) NULL COMMENT 'Variation sur 24 heures, en pourcentage.',
  `volume24hUsd` DECIMAL(24,2) NULL COMMENT 'Volume échangé sur 24 heures.',
  `capitalisationUsd` DECIMAL(24,2) NULL COMMENT 'Capitalisation de marché.',
  `plusHaut24hUsd` DECIMAL(36,18) NULL COMMENT 'Prix le plus haut sur 24 heures.',
  `plusBas24hUsd` DECIMAL(36,18) NULL COMMENT 'Prix le plus bas sur 24 heures.',
  `rangCapitalisation` INT UNSIGNED NULL COMMENT 'Rang mondial par capitalisation.',
  `dateCours` DATETIME(3) NOT NULL COMMENT 'Date du cours.',
  PRIMARY KEY (`idCours`),
  KEY `idxCoursCryptoIdCryptoDateCours` (`idCrypto`, `dateCours`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Historique des cours des cryptos en USD, alimenté par le fournisseur de cours.';

-- =============================================================================
-- Clients, comptes et sécurité
-- =============================================================================

CREATE TABLE `utilisateurs` (
  `idUtilisateur` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `prenom` VARCHAR(80) NOT NULL COMMENT 'Prénom.',
  `nom` VARCHAR(80) NOT NULL COMMENT 'Nom.',
  `email` VARCHAR(190) NOT NULL COMMENT 'Adresse email, en minuscules.',
  `dateVerificationEmail` DATETIME(3) NULL COMMENT 'Date de vérification de l''email. Vide tant qu''il n''est pas vérifié.',
  `telephone` VARCHAR(20) NULL COMMENT 'Téléphone au format international (+243970000000).',
  `estNumeroWhatsapp` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Le téléphone est aussi le numéro WhatsApp.',
  `idPays` BIGINT UNSIGNED NOT NULL COMMENT 'Pays de résidence choisi à l''inscription.',
  `motDePasseHash` VARCHAR(255) NOT NULL COMMENT 'Mot de passe haché avec argon2id. Jamais le mot de passe en clair.',
  `dateModificationMotDePasse` DATETIME(3) NULL COMMENT 'Dernier changement de mot de passe. Vide s''il n''a jamais changé.',
  `niveauVerification` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Niveau de vérification d''identité (0, 1 ou 2), voir niveauxVerification.',
  `statut` ENUM('actif','suspendu','ferme') NOT NULL DEFAULT 'actif' COMMENT 'État du compte.',
  `motifSuspension` VARCHAR(255) NULL COMMENT 'Motif affiché à l''équipe en cas de suspension.',
  `codeParrainage` VARCHAR(16) NOT NULL COMMENT 'Code de parrainage personnel (CE-7Q4K).',
  `idParrain` BIGINT UNSIGNED NULL COMMENT 'Client qui a parrainé ce compte.',
  `totpSecretChiffre` VARBINARY(255) NULL COMMENT 'Secret de l''application d''authentification, chiffré.',
  `dateActivationTotp` DATETIME(3) NULL COMMENT 'Date d''activation de l''application d''authentification.',
  `dernierPasTotp` BIGINT UNSIGNED NULL COMMENT 'Dernier intervalle de 30 s utilisé, pour refuser un code déjà employé.',
  `exigeCodeNouvelAppareil` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Code par email à la connexion sur un nouvel appareil.',
  `autoriseMultiAppareils` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Sessions simultanées sur plusieurs appareils.',
  `langue` CHAR(2) NOT NULL DEFAULT 'fr' COMMENT 'Langue de l''interface (fr, en).',
  `codeDeviseAffichage` CHAR(3) NOT NULL DEFAULT 'USD' COMMENT 'Devise d''affichage choisie (USD, CDF).',
  `theme` ENUM('systeme','clair','sombre') NOT NULL DEFAULT 'systeme' COMMENT 'Thème choisi.',
  `dateDerniereConnexion` DATETIME(3) NULL COMMENT 'Dernière connexion réussie.',
  `dateFermeture` DATETIME(3) NULL COMMENT 'Date de fermeture du compte à la demande du client.',
  `dateInscription` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date d''inscription du client (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idUtilisateur`),
  UNIQUE KEY `uqUtilisateursEmail` (`email`),
  UNIQUE KEY `uqUtilisateursCodeParrainage` (`codeParrainage`),
  KEY `idxUtilisateursStatut` (`statut`),
  KEY `idxUtilisateursIdParrain` (`idParrain`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Clients de la plateforme.';

CREATE TABLE `niveauxVerification` (
  `idNiveauVerification` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `niveau` TINYINT UNSIGNED NOT NULL COMMENT 'Numéro du niveau (0, 1, 2).',
  `libelle` VARCHAR(60) NOT NULL COMMENT 'Nom affiché.',
  `conditions` VARCHAR(255) NOT NULL COMMENT 'Ce qu''il faut fournir pour atteindre ce niveau.',
  `plafondAchatJourUsd` DECIMAL(18,2) NOT NULL COMMENT 'Achats cumulés autorisés par jour.',
  `plafondRetraitJourUsdt` DECIMAL(36,18) NOT NULL COMMENT 'Retraits cumulés autorisés par jour. 0 interdit le retrait.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idNiveauVerification`),
  UNIQUE KEY `uqNiveauxVerificationNiveau` (`niveau`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Niveaux de vérification d''identité et plafonds associés, réglables dans Règles et limites.';

CREATE TABLE `comptesMobileMoney` (
  `idCompteMobileMoney` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client propriétaire.',
  `idOperateurPays` BIGINT UNSIGNED NOT NULL COMMENT 'Opérateur et pays.',
  `numero` VARCHAR(20) NOT NULL COMMENT 'Numéro au format international.',
  `nomTitulaire` VARCHAR(120) NOT NULL COMMENT 'Nom du titulaire, qui doit correspondre au profil vérifié.',
  `estParDefaut` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Compte proposé par défaut.',
  `dateVerification` DATETIME(3) NULL COMMENT 'Vérification du numéro par code SMS.',
  `dateRetrait` DATETIME(3) NULL COMMENT 'Compte retiré par le client. Conservé pour l''historique.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idCompteMobileMoney`),
  UNIQUE KEY `uqComptesMobileMoneyIdUtilisateurNumero` (`idUtilisateur`, `numero`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Comptes Mobile Money enregistrés par un client, pour payer ou recevoir.';

CREATE TABLE `adressesEnregistrees` (
  `idAdresseEnregistree` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client propriétaire.',
  `idCryptoReseau` BIGINT UNSIGNED NOT NULL COMMENT 'Crypto et réseau de l''adresse.',
  `adresse` VARCHAR(128) NOT NULL COMMENT 'Adresse externe.',
  `libelle` VARCHAR(80) NULL COMMENT 'Nom donné par le client.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idAdresseEnregistree`),
  UNIQUE KEY `uqAdressesEnregistreesIdUtilisateurIdCryptoReseauAdresse` (`idUtilisateur`, `idCryptoReseau`, `adresse`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Carnet d''adresses crypto d''un client pour ses retraits et achats vers un portefeuille externe.';

CREATE TABLE `adressesDepotClients` (
  `idAdresseDepot` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `idCryptoReseau` BIGINT UNSIGNED NOT NULL COMMENT 'Crypto et réseau.',
  `adresse` VARCHAR(128) NOT NULL COMMENT 'Adresse de dépôt.',
  `memo` VARCHAR(64) NULL COMMENT 'Mémo ou étiquette exigée par certains réseaux.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idAdresseDepot`),
  UNIQUE KEY `uqAdressesDepotClientsAdresse` (`adresse`),
  UNIQUE KEY `uqAdressesDepotClientsIdUtilisateurIdCryptoReseau` (`idUtilisateur`, `idCryptoReseau`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Adresse de dépôt personnelle attribuée à chaque client pour chaque réseau.';

CREATE TABLE `favoris` (
  `idFavori` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `idCrypto` BIGINT UNSIGNED NOT NULL COMMENT 'Crypto.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idFavori`),
  UNIQUE KEY `uqFavorisIdUtilisateurIdCrypto` (`idUtilisateur`, `idCrypto`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Cryptos mises en favori par un client sur l''écran Marchés.';

CREATE TABLE `appareils` (
  `idAppareil` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `empreinte` CHAR(64) NOT NULL COMMENT 'Empreinte de l''appareil (hachée).',
  `nom` VARCHAR(120) NOT NULL COMMENT 'Nom lisible (Chrome · Windows, App Android 2.0.1).',
  `plateforme` ENUM('web','android','ios') NOT NULL COMMENT 'Plateforme.',
  `jetonPush` VARCHAR(255) NULL COMMENT 'Jeton Expo Push de l''application mobile.',
  `dateDerniereVue` DATETIME(3) NOT NULL COMMENT 'Dernière activité.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idAppareil`),
  UNIQUE KEY `uqAppareilsIdUtilisateurEmpreinte` (`idUtilisateur`, `empreinte`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Appareils connus d''un client, pour les alertes de nouvel appareil et les notifications push.';

CREATE TABLE `sessions` (
  `idSession` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client de la session.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre de l''équipe de la session.',
  `jetonRafraichissementHash` CHAR(64) NOT NULL COMMENT 'Jeton de rafraîchissement haché (rotation à chaque usage).',
  `jetonPrecedentHash` CHAR(64) NULL COMMENT 'Jeton remplacé à la dernière rotation. Sa réutilisation tardive révoque la session.',
  `dateRotation` DATETIME(3) NULL COMMENT 'Dernière rotation du jeton.',
  `idAppareil` BIGINT UNSIGNED NULL COMMENT 'Appareil du client.',
  `nomAppareil` VARCHAR(120) NOT NULL COMMENT 'Navigateur ou application.',
  `plateforme` ENUM('web','android','ios','backoffice') NOT NULL COMMENT 'Plateforme.',
  `versionApplication` VARCHAR(20) NULL COMMENT 'Version de l''application mobile.',
  `adresseIp` VARCHAR(45) NOT NULL COMMENT 'Adresse IP à l''ouverture.',
  `ville` VARCHAR(80) NULL COMMENT 'Ville estimée.',
  `dateDerniereActivite` DATETIME(3) NOT NULL COMMENT 'Dernière requête de la session.',
  `dateExpiration` DATETIME(3) NOT NULL COMMENT 'Fin de validité.',
  `dateRevocation` DATETIME(3) NULL COMMENT 'Fermeture manuelle ou automatique.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idSession`),
  UNIQUE KEY `uqSessionsJetonRafraichissementHash` (`jetonRafraichissementHash`),
  UNIQUE KEY `uqSessionsJetonPrecedentHash` (`jetonPrecedentHash`),
  KEY `idxSessionsIdUtilisateurDateRevocation` (`idUtilisateur`, `dateRevocation`),
  KEY `idxSessionsIdMembreDateRevocation` (`idMembre`, `dateRevocation`),
  CONSTRAINT `chkSessions1` CHECK ((idUtilisateur IS NULL) <> (idMembre IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Sessions ouvertes, pour les clients comme pour l''équipe. Une ligne appartient soit à un client, soit à un membre.';

CREATE TABLE `tentativesConnexion` (
  `idTentative` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client visé, s''il existe.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre visé, s''il existe.',
  `identifiantSaisi` VARCHAR(190) NOT NULL COMMENT 'Email ou téléphone saisi, masqué.',
  `estReussie` TINYINT(1) NOT NULL COMMENT 'Résultat.',
  `motifEchec` ENUM('motDePasse','codeInvalide','compteBloque','compteSuspendu','ipBloquee') NULL COMMENT 'Cause de l''échec.',
  `adresseIp` VARCHAR(45) NOT NULL COMMENT 'Adresse IP.',
  `nomAppareil` VARCHAR(120) NULL COMMENT 'Navigateur ou application.',
  `ville` VARCHAR(80) NULL COMMENT 'Ville estimée.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idTentative`),
  KEY `idxTentativesConnexionAdresseIpDateCreation` (`adresseIp`, `dateCreation`),
  KEY `idxTentativesConnexionIdUtilisateurDateCreation` (`idUtilisateur`, `dateCreation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Toutes les tentatives de connexion, réussies ou non, pour le blocage après échecs et l''écran Sécurité.';

CREATE TABLE `codesVerification` (
  `idCodeVerification` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client concerné.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre concerné.',
  `objet` ENUM('verificationEmail','connexion','reinitialisationMotDePasse','retrait','suppressionCompte','changementNumero') NOT NULL COMMENT 'Usage du code.',
  `canal` ENUM('email','sms') NOT NULL COMMENT 'Canal d''envoi.',
  `destination` VARCHAR(190) NOT NULL COMMENT 'Adresse ou numéro de destination.',
  `codeHash` CHAR(64) NOT NULL COMMENT 'Code ou jeton haché.',
  `referenceCible` VARCHAR(30) NULL COMMENT 'Référence liée (ordre de retrait, numéro visé).',
  `nombreEssais` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Essais déjà faits.',
  `dateExpiration` DATETIME(3) NOT NULL COMMENT 'Fin de validité.',
  `dateUtilisation` DATETIME(3) NULL COMMENT 'Date d''utilisation. Un code utilisé ne sert plus.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idCodeVerification`),
  KEY `idxCodesVerificationIdUtilisateurObjetDateExpiration` (`idUtilisateur`, `objet`, `dateExpiration`),
  CONSTRAINT `chkCodesVerification1` CHECK ((idUtilisateur IS NULL) <> (idMembre IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Codes et liens à usage unique : vérification d''email, connexion, réinitialisation, retrait, suppression de compte, changement de numéro.';

CREATE TABLE `codesSecours` (
  `idCodeSecours` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client propriétaire.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre propriétaire.',
  `codeHash` CHAR(64) NOT NULL COMMENT 'Code haché.',
  `dateUtilisation` DATETIME(3) NULL COMMENT 'Date d''utilisation.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idCodeSecours`),
  CONSTRAINT `chkCodesSecours1` CHECK ((idUtilisateur IS NULL) <> (idMembre IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Codes de secours de la validation en deux étapes, pour les clients et l''équipe.';

CREATE TABLE `preferencesNotifications` (
  `idPreferenceNotification` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `categorie` ENUM('operations','securite','parrainage','annonces') NOT NULL COMMENT 'Catégorie.',
  `parApplication` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Notification dans l''application.',
  `parEmail` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Email.',
  `parSms` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'SMS.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idPreferenceNotification`),
  UNIQUE KEY `uqPreferencesNotificationsIdUtilisateurCategorie` (`idUtilisateur`, `categorie`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Choix des canaux de notification par catégorie, pour un client.';

CREATE TABLE `consentements` (
  `idConsentement` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client, s''il est connecté.',
  `identifiantVisiteur` CHAR(36) NULL COMMENT 'Identifiant anonyme du visiteur du site.',
  `type` ENUM('conditionsGenerales','confidentialite','cookiesMesure','cookiesMarketing','communicationsMarketing') NOT NULL COMMENT 'Objet du consentement.',
  `versionDocument` VARCHAR(20) NULL COMMENT 'Version du texte accepté.',
  `estAccepte` TINYINT(1) NOT NULL COMMENT 'Accepté ou refusé.',
  `adresseIp` VARCHAR(45) NULL COMMENT 'Adresse IP.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idConsentement`),
  KEY `idxConsentementsIdUtilisateurType` (`idUtilisateur`, `type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Preuves de consentement : conditions générales, confidentialité, cookies. Une ligne par décision.';

-- =============================================================================
-- Vérification d'identité (KYC)
-- =============================================================================

CREATE TABLE `fichiers` (
  `idFichier` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `categorie` ENUM('pieceIdentite','selfie','justificatifDomicile','preuvePaiement','pieceLitige','pieceJointeTicket','releveOperateur','exportDonnees','exportRapport','justificatifAjustement') NOT NULL COMMENT 'Usage du fichier.',
  `cheminStockage` VARCHAR(255) NOT NULL COMMENT 'Clé dans le stockage objet, jamais un chemin public.',
  `nomOriginal` VARCHAR(180) NULL COMMENT 'Nom du fichier envoyé.',
  `typeMime` VARCHAR(80) NOT NULL COMMENT 'Type du fichier (image/jpeg).',
  `tailleOctets` INT UNSIGNED NOT NULL COMMENT 'Taille.',
  `empreinteSha256` CHAR(64) NOT NULL COMMENT 'Empreinte pour vérifier l''intégrité.',
  `estChiffre` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Fichier chiffré au repos.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client qui a envoyé le fichier.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre qui a envoyé le fichier.',
  `dateSuppressionPrevue` DATETIME(3) NULL COMMENT 'Date d''effacement prévue par la politique de conservation.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idFichier`),
  KEY `idxFichiersDateSuppressionPrevue` (`dateSuppressionPrevue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Fichiers envoyés ou produits (pièces d''identité, preuves de paiement, relevés, exports). La base garde la référence, pas le contenu.';

CREATE TABLE `verificationsIdentite` (
  `idVerificationIdentite` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `niveauDemande` TINYINT UNSIGNED NOT NULL COMMENT 'Niveau visé (1 ou 2).',
  `typeDocument` ENUM('carteElecteur','passeport','permisConduire','justificatifDomicile') NOT NULL COMMENT 'Document fourni.',
  `idPaysDocument` BIGINT UNSIGNED NULL COMMENT 'Pays d''émission du document.',
  `numeroDocumentChiffre` VARBINARY(255) NULL COMMENT 'Numéro du document, chiffré.',
  `nomDeclare` VARCHAR(160) NOT NULL COMMENT 'Nom complet déclaré.',
  `dateNaissance` DATE NULL COMMENT 'Date de naissance déclarée.',
  `statut` ENUM('enAttente','enCours','validee','refusee','nouveauDocumentDemande') NOT NULL DEFAULT 'enAttente' COMMENT 'État de la demande.',
  `motifRefus` VARCHAR(255) NULL COMMENT 'Motif affiché au client en cas de refus.',
  `controles` JSON NULL COMMENT 'Résultat des contrôles cochés par l''examinateur.',
  `idMembreExaminateur` BIGINT UNSIGNED NULL COMMENT 'Membre qui a examiné.',
  `dateSoumission` DATETIME(3) NOT NULL COMMENT 'Envoi par le client.',
  `dateDecision` DATETIME(3) NULL COMMENT 'Décision.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idVerificationIdentite`),
  KEY `idxVerificationsIdentiteStatutDateSoumission` (`statut`, `dateSoumission`),
  KEY `idxVerificationsIdentiteIdUtilisateur` (`idUtilisateur`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Demandes de vérification d''identité et décision de l''équipe.';

CREATE TABLE `documentsVerification` (
  `idDocumentVerification` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idVerificationIdentite` BIGINT UNSIGNED NOT NULL COMMENT 'Demande.',
  `idFichier` BIGINT UNSIGNED NOT NULL COMMENT 'Fichier.',
  `face` ENUM('recto','verso','selfie','justificatif') NOT NULL COMMENT 'Nature de l''image.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idDocumentVerification`),
  UNIQUE KEY `uqDocumentsVerificationIdVerificationIdentiteFace` (`idVerificationIdentite`, `face`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Images rattachées à une demande : recto, verso, selfie, justificatif.';

-- =============================================================================
-- Opérations
-- =============================================================================

CREATE TABLE `operations` (
  `idOperation` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `reference` VARCHAR(20) NOT NULL COMMENT 'Référence publique lisible (CE-48213), affichée au client et au support.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client à l''origine de l''opération.',
  `type` ENUM('achat','vente','conversion','envoi','depot','retrait','retraitParrainage') NOT NULL COMMENT 'Type d''opération.',
  `statut` ENUM('initie','enAttentePaiement','paiementDeclare','enVerification','enTraitement','termine','confirme','echoue','annule') NOT NULL DEFAULT 'initie' COMMENT 'Statut courant, toujours affiché avec une icône et un texte.',
  `idCrypto` BIGINT UNSIGNED NOT NULL COMMENT 'Crypto principale.',
  `idCryptoReseau` BIGINT UNSIGNED NULL COMMENT 'Réseau, pour les opérations sur la blockchain.',
  `montantCrypto` DECIMAL(36,18) NOT NULL COMMENT 'Montant de crypto concerné.',
  `montantFiat` DECIMAL(18,2) NULL COMMENT 'Montant fiat concerné, pour les achats et les ventes.',
  `codeDevise` CHAR(3) NULL COMMENT 'Devise du montant fiat (USD).',
  `coursApplique` DECIMAL(36,18) NULL COMMENT 'Prix d''une unité de crypto en USD, bloqué à la confirmation.',
  `pourcentageFrais` DECIMAL(6,3) NOT NULL COMMENT 'Pourcentage de frais appliqué, copié du paramètre au moment de la création.',
  `montantFrais` DECIMAL(36,18) NOT NULL COMMENT 'Montant des frais.',
  `uniteFrais` VARCHAR(10) NOT NULL COMMENT 'Unité des frais (USD, USDT).',
  `montantTotal` DECIMAL(36,18) NOT NULL COMMENT 'Total payé ou débité, frais compris.',
  `cleIdempotence` VARCHAR(64) NOT NULL COMMENT 'Clé envoyée par le client pour empêcher les doublons.',
  `plateforme` ENUM('web','android','ios','backoffice') NOT NULL COMMENT 'Origine de la demande.',
  `adresseIp` VARCHAR(45) NULL COMMENT 'Adresse IP du client.',
  `idMembreAssigne` BIGINT UNSIGNED NULL COMMENT 'Membre de l''équipe qui traite l''opération.',
  `dateAssignation` DATETIME(3) NULL COMMENT 'Prise en charge par l''équipe.',
  `dateExpiration` DATETIME(3) NULL COMMENT 'Fin du délai de paiement ou de validité du cours.',
  `dateFin` DATETIME(3) NULL COMMENT 'Passage à un statut final.',
  `motifEchec` VARCHAR(255) NULL COMMENT 'Raison affichée au client en cas d''échec, de rejet ou d''annulation.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idOperation`),
  UNIQUE KEY `uqOperationsReference` (`reference`),
  UNIQUE KEY `uqOperationsIdUtilisateurCleIdempotence` (`idUtilisateur`, `cleIdempotence`),
  KEY `idxOperationsStatutTypeDateCreation` (`statut`, `type`, `dateCreation`),
  KEY `idxOperationsIdUtilisateurDateCreation` (`idUtilisateur`, `dateCreation`),
  KEY `idxOperationsIdMembreAssigneStatut` (`idMembreAssigne`, `statut`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Table commune à toutes les opérations : achat, vente, conversion, envoi, dépôt, retrait, retrait des gains de parrainage.';

CREATE TABLE `detailsAchats` (
  `idOperation` BIGINT UNSIGNED NOT NULL COMMENT 'Opération (clé primaire et étrangère).',
  `idCompteMobileMoney` BIGINT UNSIGNED NOT NULL COMMENT 'Compte du client qui paie.',
  `idCompteMarchand` BIGINT UNSIGNED NOT NULL COMMENT 'Compte marchand qui reçoit le paiement.',
  `versPortefeuilleInterne` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Cryptos créditées sur le portefeuille Congo Exchange du client.',
  `adresseReception` VARCHAR(128) NULL COMMENT 'Adresse externe de réception, si le client en a choisi une.',
  `idTransactionMobileMoney` VARCHAR(60) NULL COMMENT 'Identifiant de la transaction donné par l''opérateur.',
  `idFichierPreuve` BIGINT UNSIGNED NULL COMMENT 'Capture du paiement envoyée par le client.',
  `dateDeclarationPaiement` DATETIME(3) NULL COMMENT 'Clic sur « J''ai payé ».',
  `txidEnvoi` VARCHAR(128) NULL COMMENT 'Transaction blockchain d''envoi, si la crypto part vers une adresse externe.',
  PRIMARY KEY (`idOperation`),
  KEY `idxDetailsAchatsIdTransactionMobileMoney` (`idTransactionMobileMoney`),
  KEY `idxDetailsAchatsTxidEnvoi` (`txidEnvoi`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Détails d''un achat de crypto payé par Mobile Money.';

CREATE TABLE `detailsVentes` (
  `idOperation` BIGINT UNSIGNED NOT NULL COMMENT 'Opération (clé primaire et étrangère).',
  `idCompteMobileMoney` BIGINT UNSIGNED NOT NULL COMMENT 'Compte du client qui reçoit le paiement.',
  `depuisPortefeuilleInterne` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Cryptos prises sur le solde Congo Exchange du client.',
  `adresseEnvoi` VARCHAR(128) NULL COMMENT 'Adresse de Congo Exchange où le client envoie ses cryptos.',
  `dateExpirationAdresse` DATETIME(3) NULL COMMENT 'Fin de validité de l''adresse d''envoi.',
  `txidReception` VARCHAR(128) NULL COMMENT 'Transaction reçue du client.',
  `confirmations` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Confirmations reçues.',
  `idCompteMarchand` BIGINT UNSIGNED NULL COMMENT 'Compte marchand utilisé pour payer le client.',
  `idTransactionPaiement` VARCHAR(60) NULL COMMENT 'Identifiant du paiement Mobile Money sortant.',
  `idFichierPreuve` BIGINT UNSIGNED NULL COMMENT 'Capture du paiement sortant.',
  `datePaiement` DATETIME(3) NULL COMMENT 'Paiement du client.',
  PRIMARY KEY (`idOperation`),
  KEY `idxDetailsVentesTxidReception` (`txidReception`),
  KEY `idxDetailsVentesIdTransactionPaiement` (`idTransactionPaiement`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Détails d''une vente : le client envoie ses cryptos, l''équipe paie sur son compte Mobile Money.';

CREATE TABLE `detailsConversions` (
  `idOperation` BIGINT UNSIGNED NOT NULL COMMENT 'Opération (clé primaire et étrangère).',
  `idCryptoCible` BIGINT UNSIGNED NOT NULL COMMENT 'Crypto obtenue.',
  `montantCible` DECIMAL(36,18) NOT NULL COMMENT 'Montant obtenu.',
  `tauxConversion` DECIMAL(36,18) NOT NULL COMMENT 'Unités de crypto cible pour une unité de crypto source.',
  PRIMARY KEY (`idOperation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Détails d''une conversion entre deux cryptos du portefeuille.';

CREATE TABLE `detailsEnvois` (
  `idOperation` BIGINT UNSIGNED NOT NULL COMMENT 'Opération (clé primaire et étrangère).',
  `idUtilisateurDestinataire` BIGINT UNSIGNED NOT NULL COMMENT 'Client qui reçoit.',
  `message` VARCHAR(140) NULL COMMENT 'Message facultatif.',
  `estBloquePourControle` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Montant au-dessus du seuil de contrôle des transferts.',
  `idMembreControle` BIGINT UNSIGNED NULL COMMENT 'Membre qui a débloqué ou refusé.',
  PRIMARY KEY (`idOperation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Détails d''un envoi entre deux clients Congo Exchange.';

CREATE TABLE `detailsDepots` (
  `idOperation` BIGINT UNSIGNED NOT NULL COMMENT 'Opération (clé primaire et étrangère).',
  `idAdresseDepot` BIGINT UNSIGNED NOT NULL COMMENT 'Adresse de dépôt du client.',
  `txid` VARCHAR(128) NOT NULL COMMENT 'Transaction blockchain.',
  `adresseSource` VARCHAR(128) NULL COMMENT 'Adresse d''origine.',
  `numeroBloc` BIGINT UNSIGNED NULL COMMENT 'Bloc de la transaction.',
  `confirmations` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Confirmations reçues.',
  `estSousMinimum` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Montant inférieur au minimum : non crédité, traité par le support.',
  PRIMARY KEY (`idOperation`),
  UNIQUE KEY `uqDetailsDepotsTxidIdAdresseDepot` (`txid`, `idAdresseDepot`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Détails d''un dépôt crypto reçu sur l''adresse de dépôt du client.';

CREATE TABLE `detailsRetraits` (
  `idOperation` BIGINT UNSIGNED NOT NULL COMMENT 'Opération (clé primaire et étrangère).',
  `adresseDestination` VARCHAR(128) NOT NULL COMMENT 'Adresse externe.',
  `idAdresseEnregistree` BIGINT UNSIGNED NULL COMMENT 'Adresse du carnet utilisée.',
  `dateConfirmationCode` DATETIME(3) NULL COMMENT 'Validation du code envoyé au client.',
  `exigeSuperAdmin` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Montant au-dessus du seuil Super administrateur.',
  `idMembreValidation1` BIGINT UNSIGNED NULL COMMENT 'Première validation.',
  `dateValidation1` DATETIME(3) NULL COMMENT 'Date de la première validation.',
  `idMembreValidation2` BIGINT UNSIGNED NULL COMMENT 'Seconde validation, par un autre membre.',
  `dateValidation2` DATETIME(3) NULL COMMENT 'Date de la seconde validation.',
  `txid` VARCHAR(128) NULL COMMENT 'Transaction d''envoi.',
  `dateDiffusion` DATETIME(3) NULL COMMENT 'Envoi sur le réseau.',
  PRIMARY KEY (`idOperation`),
  KEY `idxDetailsRetraitsTxid` (`txid`),
  CONSTRAINT `chkDetailsRetraits1` CHECK (idMembreValidation2 IS NULL OR idMembreValidation2 <> idMembreValidation1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Détails d''un retrait vers une adresse externe, avec la double validation.';

CREATE TABLE `etapesOperations` (
  `idEtapeOperation` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idOperation` BIGINT UNSIGNED NOT NULL COMMENT 'Opération.',
  `statutPrecedent` ENUM('initie','enAttentePaiement','paiementDeclare','enVerification','enTraitement','termine','confirme','echoue','annule') NULL COMMENT 'Statut avant le changement.',
  `statutNouveau` ENUM('initie','enAttentePaiement','paiementDeclare','enVerification','enTraitement','termine','confirme','echoue','annule') NOT NULL COMMENT 'Statut après le changement.',
  `auteur` ENUM('client','membre','systeme') NOT NULL COMMENT 'Qui a provoqué le changement.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre auteur.',
  `commentaire` VARCHAR(255) NULL COMMENT 'Précision affichée dans la frise.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idEtapeOperation`),
  KEY `idxEtapesOperationsIdOperationDateCreation` (`idOperation`, `dateCreation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Historique des changements de statut d''une opération, affiché sous forme de frise.';

CREATE TABLE `controlesOperations` (
  `idControleOperation` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idOperation` BIGINT UNSIGNED NOT NULL COMMENT 'Opération.',
  `code` VARCHAR(40) NOT NULL COMMENT 'Code du contrôle (paiementRecu, montantExact).',
  `libelle` VARCHAR(160) NOT NULL COMMENT 'Texte affiché.',
  `estValide` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Contrôle validé.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre qui a coché.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idControleOperation`),
  UNIQUE KEY `uqControlesOperationsIdOperationCode` (`idOperation`, `code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Contrôles cochés par l''équipe avant de valider une opération (paiement reçu, montant exact...).';

-- =============================================================================
-- Registre comptable et soldes
-- =============================================================================

CREATE TABLE `comptesRegistre` (
  `idCompteRegistre` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `type` ENUM('clientDisponible','clientBloque','clientParrainage','reserveCrypto','reserveMobileMoney','revenusFrais','fraisReseau','attente','compensation') NOT NULL COMMENT 'Nature du compte.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client, pour les comptes clients.',
  `idCrypto` BIGINT UNSIGNED NULL COMMENT 'Crypto du compte.',
  `codeDevise` CHAR(3) NULL COMMENT 'Devise, pour les comptes fiat.',
  `idCompteMarchand` BIGINT UNSIGNED NULL COMMENT 'Compte marchand, pour les réserves Mobile Money.',
  `idAdresseReserve` BIGINT UNSIGNED NULL COMMENT 'Adresse de réserve, pour les réserves crypto.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idCompteRegistre`),
  UNIQUE KEY `uqComptesRegistreIdentite` (`type`, (COALESCE(`idUtilisateur`, 0)), (COALESCE(`idCrypto`, 0)), (COALESCE(`codeDevise`, '')), (COALESCE(`idCompteMarchand`, 0)), (COALESCE(`idAdresseReserve`, 0))),
  CONSTRAINT `chkComptesRegistre1` CHECK ((idCrypto IS NULL) <> (codeDevise IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Comptes du registre : soldes des clients, réserves de la plateforme, revenus de frais.';

CREATE TABLE `transactionsRegistre` (
  `idTransactionRegistre` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `libelle` VARCHAR(160) NOT NULL COMMENT 'Description (Achat CE-48213).',
  `idOperation` BIGINT UNSIGNED NULL COMMENT 'Opération à l''origine.',
  `idAjustementSolde` BIGINT UNSIGNED NULL COMMENT 'Ajustement à l''origine.',
  `idRemboursement` BIGINT UNSIGNED NULL COMMENT 'Remboursement à l''origine.',
  `idParrainage` BIGINT UNSIGNED NULL COMMENT 'Gain de parrainage à l''origine.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idTransactionRegistre`),
  KEY `idxTransactionsRegistreIdOperation` (`idOperation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Regroupe les écritures d''un même mouvement. Toujours équilibrée.';

CREATE TABLE `ecrituresRegistre` (
  `idEcriture` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idTransactionRegistre` BIGINT UNSIGNED NOT NULL COMMENT 'Transaction.',
  `idCompteRegistre` BIGINT UNSIGNED NOT NULL COMMENT 'Compte mouvementé.',
  `sens` ENUM('debit','credit') NOT NULL COMMENT 'Sens.',
  `montant` DECIMAL(36,18) NOT NULL COMMENT 'Montant, toujours positif.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idEcriture`),
  KEY `idxEcrituresRegistreIdCompteRegistreDateCreation` (`idCompteRegistre`, `dateCreation`),
  CONSTRAINT `chkEcrituresRegistre1` CHECK (montant > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Lignes de débit et de crédit. Ajout seul : aucune modification ni suppression.';

CREATE TABLE `soldesComptes` (
  `idCompteRegistre` BIGINT UNSIGNED NOT NULL COMMENT 'Compte (clé primaire et étrangère).',
  `solde` DECIMAL(36,18) NOT NULL DEFAULT 0 COMMENT 'Solde.',
  `version` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Compteur de versions pour le verrouillage optimiste.',
  PRIMARY KEY (`idCompteRegistre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Solde courant de chaque compte, tenu à jour par le service de registre dans la même transaction que les écritures. Sert à lire vite ; la source de vérité reste ecrituresRegistre.';

-- =============================================================================
-- Parrainage
-- =============================================================================

CREATE TABLE `parrainages` (
  `idParrainage` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idParrain` BIGINT UNSIGNED NOT NULL COMMENT 'Parrain.',
  `idFilleul` BIGINT UNSIGNED NOT NULL COMMENT 'Filleul.',
  `montantGain` DECIMAL(18,2) NOT NULL COMMENT 'Gain en USD, copié du paramètre au moment de l''inscription.',
  `statut` ENUM('enAttente','credite','aExaminer','annule') NOT NULL DEFAULT 'enAttente' COMMENT 'enAttente jusqu''à la vérification de l''email du filleul.',
  `dateCredit` DATETIME(3) NULL COMMENT 'Crédit du gain.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idParrainage`),
  UNIQUE KEY `uqParrainagesIdFilleul` (`idFilleul`),
  KEY `idxParrainagesIdParrainStatut` (`idParrain`, `statut`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Un gain de parrainage par filleul inscrit.';

-- =============================================================================
-- Litiges, remboursements et ajustements
-- =============================================================================

CREATE TABLE `litiges` (
  `idLitige` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `reference` VARCHAR(20) NOT NULL COMMENT 'Référence lisible (L-0231).',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client concerné.',
  `idOperation` BIGINT UNSIGNED NULL COMMENT 'Opération liée.',
  `motif` ENUM('paiementDouble','montantDifferent','mauvaisReseau','paiementNonRattache','venteNonPayee','autre') NOT NULL COMMENT 'Motif.',
  `description` TEXT NOT NULL COMMENT 'Message du client ou constat de l''équipe.',
  `montantEnJeu` DECIMAL(36,18) NULL COMMENT 'Montant concerné.',
  `uniteMontant` VARCHAR(10) NULL COMMENT 'Unité du montant (USD, USDT).',
  `statut` ENUM('aAnalyser','enAttenteClient','remboursementPropose','rembourse','refuse','clos') NOT NULL DEFAULT 'aAnalyser' COMMENT 'État.',
  `origine` ENUM('client','equipe','rapprochement') NOT NULL COMMENT 'Qui a ouvert le litige.',
  `controles` JSON NULL COMMENT 'Vérifications cochées pendant l''analyse.',
  `idMembreAssigne` BIGINT UNSIGNED NULL COMMENT 'Membre en charge.',
  `dateAssignation` DATETIME(3) NULL COMMENT 'Première prise en charge.',
  `decision` TEXT NULL COMMENT 'Décision et message envoyé au client.',
  `dateCloture` DATETIME(3) NULL COMMENT 'Clôture.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idLitige`),
  UNIQUE KEY `uqLitigesReference` (`reference`),
  KEY `idxLitigesStatutDateCreation` (`statut`, `dateCreation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Réclamations ouvertes par un client, par l''équipe ou par le rapprochement.';

CREATE TABLE `piecesLitiges` (
  `idPieceLitige` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idLitige` BIGINT UNSIGNED NOT NULL COMMENT 'Litige.',
  `idFichier` BIGINT UNSIGNED NOT NULL COMMENT 'Fichier.',
  `description` VARCHAR(160) NULL COMMENT 'Légende (Paiement 1).',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idPieceLitige`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Preuves rattachées à un litige.';

CREATE TABLE `remboursements` (
  `idRemboursement` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idLitige` BIGINT UNSIGNED NOT NULL COMMENT 'Litige d''origine.',
  `montant` DECIMAL(36,18) NOT NULL COMMENT 'Montant remboursé.',
  `unite` VARCHAR(10) NOT NULL COMMENT 'Unité (USD, USDT).',
  `idCompteMobileMoney` BIGINT UNSIGNED NULL COMMENT 'Compte Mobile Money du client.',
  `idCompteMarchand` BIGINT UNSIGNED NULL COMMENT 'Compte marchand qui a payé le client.',
  `adresseCrypto` VARCHAR(128) NULL COMMENT 'Adresse, pour un remboursement en crypto.',
  `idCryptoReseau` BIGINT UNSIGNED NULL COMMENT 'Réseau, pour un remboursement en crypto.',
  `fraisOperateurACharge` ENUM('congoExchange','client') NOT NULL DEFAULT 'congoExchange' COMMENT 'Qui paie les frais de l''opérateur.',
  `statut` ENUM('propose','valide','execute','refuse') NOT NULL DEFAULT 'propose' COMMENT 'État.',
  `idMembreProposant` BIGINT UNSIGNED NOT NULL COMMENT 'Membre qui propose.',
  `idMembreValidateur` BIGINT UNSIGNED NULL COMMENT 'Membre qui valide (rôle Finance).',
  `idTransactionExterne` VARCHAR(128) NULL COMMENT 'Identifiant du paiement ou de la transaction.',
  `motifRefus` VARCHAR(255) NULL COMMENT 'Motif du refus par Finance.',
  `dateValidation` DATETIME(3) NULL COMMENT 'Validation.',
  `dateExecution` DATETIME(3) NULL COMMENT 'Exécution.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idRemboursement`),
  KEY `idxRemboursementsIdTransactionExterne` (`idTransactionExterne`),
  CONSTRAINT `chkRemboursements1` CHECK (idMembreValidateur IS NULL OR idMembreValidateur <> idMembreProposant),
  CONSTRAINT `chkRemboursements2` CHECK ((idCompteMobileMoney IS NULL) <> (adresseCrypto IS NULL)),
  CONSTRAINT `chkRemboursements3` CHECK ((adresseCrypto IS NULL) = (idCryptoReseau IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Remboursement proposé par une personne et exécuté après validation d''une autre.';

CREATE TABLE `ajustementsSolde` (
  `idAjustementSolde` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `idCrypto` BIGINT UNSIGNED NOT NULL COMMENT 'Actif ajusté.',
  `sens` ENUM('credit','debit') NOT NULL COMMENT 'Crédit ou débit.',
  `montant` DECIMAL(36,18) NOT NULL COMMENT 'Montant.',
  `motif` ENUM('gesteCommercial','correctionErreur','incidentTechnique','decisionLitige','autre') NOT NULL COMMENT 'Motif.',
  `commentaire` VARCHAR(255) NULL COMMENT 'Précision.',
  `referenceLiee` VARCHAR(20) NULL COMMENT 'Référence liée (L-0230).',
  `idFichierJustificatif` BIGINT UNSIGNED NULL COMMENT 'Justificatif.',
  `statut` ENUM('enAttente','approuve','refuse') NOT NULL DEFAULT 'enAttente' COMMENT 'État.',
  `idMembreDemandeur` BIGINT UNSIGNED NOT NULL COMMENT 'Membre qui demande.',
  `idMembreApprobateur` BIGINT UNSIGNED NULL COMMENT 'Membre qui approuve.',
  `dateDecision` DATETIME(3) NULL COMMENT 'Décision.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idAjustementSolde`),
  CONSTRAINT `chkAjustementsSolde1` CHECK (montant > 0),
  CONSTRAINT `chkAjustementsSolde2` CHECK (idMembreApprobateur IS NULL OR idMembreApprobateur <> idMembreDemandeur)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Corrections manuelles d''un solde client, soumises à approbation.';

-- =============================================================================
-- Rapprochement des réserves
-- =============================================================================

CREATE TABLE `relevesOperateurs` (
  `idReleve` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idCompteMarchand` BIGINT UNSIGNED NOT NULL COMMENT 'Compte marchand.',
  `dateJournee` DATE NOT NULL COMMENT 'Journée couverte.',
  `dateDebut` DATETIME(3) NOT NULL COMMENT 'Début de la journée, à l''heure locale du compte marchand (UTC).',
  `idFichier` BIGINT UNSIGNED NOT NULL COMMENT 'Fichier importé.',
  `totalReleve` DECIMAL(18,2) NOT NULL COMMENT 'Total des entrées du relevé.',
  `nombreTransactions` INT UNSIGNED NOT NULL COMMENT 'Nombre de lignes.',
  `soldeFinJournee` DECIMAL(18,2) NULL COMMENT 'Solde indiqué par l''opérateur.',
  `statut` ENUM('importe','enCours','cloture') NOT NULL DEFAULT 'importe' COMMENT 'État.',
  `idMembreImport` BIGINT UNSIGNED NOT NULL COMMENT 'Membre qui a importé.',
  `idMembreCloture` BIGINT UNSIGNED NULL COMMENT 'Membre qui a clôturé.',
  `dateCloture` DATETIME(3) NULL COMMENT 'Clôture.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idReleve`),
  UNIQUE KEY `uqRelevesOperateursIdCompteMarchandDateJournee` (`idCompteMarchand`, `dateJournee`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Relevé journalier d''un compte marchand importé depuis le fichier de l''opérateur.';

CREATE TABLE `lignesReleves` (
  `idLigneReleve` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idReleve` BIGINT UNSIGNED NOT NULL COMMENT 'Relevé.',
  `idTransactionOperateur` VARCHAR(60) NULL COMMENT 'Identifiant donné par l''opérateur.',
  `montant` DECIMAL(18,2) NOT NULL COMMENT 'Montant.',
  `numeroPayeur` VARCHAR(20) NULL COMMENT 'Numéro du payeur, masqué à l''affichage.',
  `dateTransaction` DATETIME(3) NOT NULL COMMENT 'Heure de la transaction.',
  `idOperation` BIGINT UNSIGNED NULL COMMENT 'Opération rapprochée.',
  `etat` ENUM('rapproche','ecart','explique') NOT NULL DEFAULT 'ecart' COMMENT 'Résultat.',
  `commentaire` VARCHAR(255) NULL COMMENT 'Explication de l''écart.',
  `idLitige` BIGINT UNSIGNED NULL COMMENT 'Litige ouvert pour l''écart.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idLigneReleve`),
  KEY `idxLignesRelevesIdReleveEtat` (`idReleve`, `etat`),
  KEY `idxLignesRelevesIdTransactionOperateur` (`idTransactionOperateur`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Lignes d''un relevé et leur rapprochement. Une ligne sans transaction opérateur représente un ordre validé absent du relevé.';

-- =============================================================================
-- Assistance et contact
-- =============================================================================

CREATE TABLE `tickets` (
  `idTicket` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `reference` VARCHAR(20) NOT NULL COMMENT 'Référence lisible (T-1042).',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `idOperation` BIGINT UNSIGNED NULL COMMENT 'Opération concernée.',
  `sujet` VARCHAR(160) NOT NULL COMMENT 'Sujet.',
  `categorie` ENUM('achat','vente','depot','retrait','identite','compte','parrainage','autre') NOT NULL COMMENT 'Catégorie.',
  `statut` ENUM('ouvert','enAttenteClient','resolu','ferme') NOT NULL DEFAULT 'ouvert' COMMENT 'État.',
  `priorite` ENUM('basse','normale','haute') NOT NULL DEFAULT 'normale' COMMENT 'Priorité.',
  `canal` ENUM('application','web','whatsapp','email') NOT NULL COMMENT 'Canal d''arrivée.',
  `idMembreAssigne` BIGINT UNSIGNED NULL COMMENT 'Membre en charge.',
  `dateResolution` DATETIME(3) NULL COMMENT 'Résolution.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idTicket`),
  UNIQUE KEY `uqTicketsReference` (`reference`),
  KEY `idxTicketsStatutDateCreation` (`statut`, `dateCreation`),
  KEY `idxTicketsIdUtilisateur` (`idUtilisateur`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Demandes d''assistance.';

CREATE TABLE `messagesTickets` (
  `idMessageTicket` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idTicket` BIGINT UNSIGNED NOT NULL COMMENT 'Ticket.',
  `auteur` ENUM('client','membre','systeme') NOT NULL COMMENT 'Auteur.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre auteur.',
  `contenu` TEXT NOT NULL COMMENT 'Message.',
  `estNoteInterne` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Visible seulement par l''équipe.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idMessageTicket`),
  KEY `idxMessagesTicketsIdTicketDateCreation` (`idTicket`, `dateCreation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Messages d''un ticket, y compris les notes internes invisibles du client.';

CREATE TABLE `piecesJointesTickets` (
  `idPieceJointe` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idMessageTicket` BIGINT UNSIGNED NOT NULL COMMENT 'Message.',
  `idFichier` BIGINT UNSIGNED NOT NULL COMMENT 'Fichier.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idPieceJointe`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Fichiers joints à un message.';

CREATE TABLE `reponsesTypes` (
  `idReponseType` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `titre` VARCHAR(120) NOT NULL COMMENT 'Titre.',
  `contenu` TEXT NOT NULL COMMENT 'Texte, avec variables {{prenom}} ou {{reference}}.',
  `categorie` VARCHAR(40) NULL COMMENT 'Catégorie.',
  `estActive` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Proposée.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idReponseType`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Réponses préparées pour le support.';

CREATE TABLE `demandesContact` (
  `idDemandeContact` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `type` ENUM('contact','partenariat') NOT NULL COMMENT 'Formulaire d''origine.',
  `nom` VARCHAR(160) NOT NULL COMMENT 'Nom ou nom de la structure.',
  `email` VARCHAR(190) NULL COMMENT 'Email.',
  `telephone` VARCHAR(20) NULL COMMENT 'Téléphone.',
  `idPays` BIGINT UNSIGNED NULL COMMENT 'Pays.',
  `sujet` VARCHAR(160) NULL COMMENT 'Sujet ou type de partenariat.',
  `message` TEXT NULL COMMENT 'Message.',
  `statut` ENUM('nouvelle','enCours','traitee') NOT NULL DEFAULT 'nouvelle' COMMENT 'État.',
  `idMembreAssigne` BIGINT UNSIGNED NULL COMMENT 'Membre en charge.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idDemandeContact`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Messages des formulaires publics Contact et Devenir partenaire.';

-- =============================================================================
-- Notifications, messages et annonces
-- =============================================================================

CREATE TABLE `notifications` (
  `idNotification` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `categorie` ENUM('operations','securite','parrainage','annonces') NOT NULL COMMENT 'Catégorie.',
  `code` VARCHAR(60) NOT NULL COMMENT 'Événement annoncé (achatTermine).',
  `titre` VARCHAR(120) NOT NULL COMMENT 'Titre.',
  `contenu` VARCHAR(500) NOT NULL COMMENT 'Texte.',
  `lien` VARCHAR(255) NULL COMMENT 'Écran ouvert au toucher.',
  `idOperation` BIGINT UNSIGNED NULL COMMENT 'Opération liée.',
  `dateLecture` DATETIME(3) NULL COMMENT 'Lecture.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idNotification`),
  KEY `idxNotificationsIdUtilisateurDateLectureDateCreation` (`idUtilisateur`, `dateLecture`, `dateCreation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Notifications du centre de notifications du client.';

CREATE TABLE `modelesMessages` (
  `idModeleMessage` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `code` VARCHAR(60) NOT NULL COMMENT 'Code du modèle (achatTermine).',
  `canal` ENUM('email','sms','push','application') NOT NULL COMMENT 'Canal.',
  `langue` CHAR(2) NOT NULL DEFAULT 'fr' COMMENT 'Langue.',
  `objet` VARCHAR(160) NULL COMMENT 'Objet ou titre.',
  `contenu` TEXT NOT NULL COMMENT 'Texte avec variables {{prenom}}, {{montant}}...',
  `variables` JSON NULL COMMENT 'Liste des variables autorisées.',
  `estActif` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Modèle utilisé.',
  `idMembreModificateur` BIGINT UNSIGNED NULL COMMENT 'Dernier membre qui l''a modifié.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idModeleMessage`),
  UNIQUE KEY `uqModelesMessagesCodeCanalLangue` (`code`, `canal`, `langue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Modèles des emails, SMS et notifications, modifiables dans le back-office.';

CREATE TABLE `envoisMessages` (
  `idEnvoiMessage` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idModeleMessage` BIGINT UNSIGNED NULL COMMENT 'Modèle utilisé.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client destinataire.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre destinataire.',
  `canal` ENUM('email','sms','push') NOT NULL COMMENT 'Canal.',
  `destinationMasquee` VARCHAR(190) NOT NULL COMMENT 'Destination masquée (r•••@exemple.com).',
  `contenuChiffre` BLOB NULL COMMENT 'Destination et texte chiffrés, gardés jusqu''à l''envoi réussi.',
  `statut` ENUM('enFile','envoye','delivre','echoue','abandonne') NOT NULL DEFAULT 'enFile' COMMENT 'État.',
  `fournisseur` VARCHAR(40) NULL COMMENT 'Fournisseur utilisé.',
  `idExterne` VARCHAR(120) NULL COMMENT 'Identifiant chez le fournisseur.',
  `nombreTentatives` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Tentatives.',
  `derniereErreur` VARCHAR(255) NULL COMMENT 'Dernière erreur.',
  `dateProchainEssai` DATETIME(3) NULL COMMENT 'Prochaine tentative.',
  `dateLimite` DATETIME(3) NULL COMMENT 'Le message n''est plus envoyé après cette date.',
  `dateEnvoi` DATETIME(3) NULL COMMENT 'Envoi réussi.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idEnvoiMessage`),
  KEY `idxEnvoisMessagesStatutCanalDateCreation` (`statut`, `canal`, `dateCreation`),
  KEY `idxEnvoisMessagesStatutDateProchainEssai` (`statut`, `dateProchainEssai`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Suivi de chaque message envoyé, pour les files et la supervision.';

CREATE TABLE `annonces` (
  `idAnnonce` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `titre` VARCHAR(160) NOT NULL COMMENT 'Titre.',
  `contenu` TEXT NOT NULL COMMENT 'Message.',
  `type` ENUM('information','maintenance','nouveaute') NOT NULL COMMENT 'Nature.',
  `canaux` SET('banniere','notification','email') NOT NULL COMMENT 'Canaux de diffusion.',
  `audience` JSON NULL COMMENT 'Ciblage (tous, pays, clients non vérifiés).',
  `statut` ENUM('brouillon','programmee','publiee','archivee') NOT NULL DEFAULT 'brouillon' COMMENT 'État.',
  `dateDebut` DATETIME(3) NULL COMMENT 'Début de diffusion.',
  `dateFin` DATETIME(3) NULL COMMENT 'Fin de diffusion.',
  `idMembreAuteur` BIGINT UNSIGNED NOT NULL COMMENT 'Auteur.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idAnnonce`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Annonces affichées en bannière, en notification ou par email.';

-- =============================================================================
-- Contenus du site
-- =============================================================================

CREATE TABLE `pagesContenu` (
  `idPageContenu` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `slug` VARCHAR(80) NOT NULL COMMENT 'Identifiant d''URL (conditions-generales).',
  `type` ENUM('page','legal','faq') NOT NULL COMMENT 'Nature.',
  `nomInterne` VARCHAR(120) NOT NULL COMMENT 'Nom affiché dans le back-office.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idPageContenu`),
  UNIQUE KEY `uqPagesContenuSlug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Pages éditables du site et de l''application.';

CREATE TABLE `versionsPages` (
  `idVersionPage` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idPageContenu` BIGINT UNSIGNED NOT NULL COMMENT 'Page.',
  `langue` CHAR(2) NOT NULL DEFAULT 'fr' COMMENT 'Langue.',
  `numeroVersion` VARCHAR(20) NOT NULL COMMENT 'Numéro (v12, 1.0).',
  `titre` VARCHAR(160) NOT NULL COMMENT 'Titre.',
  `sousTitre` VARCHAR(255) NULL COMMENT 'Sous-titre.',
  `contenu` MEDIUMTEXT NOT NULL COMMENT 'Contenu structuré (blocs JSON ou Markdown).',
  `statut` ENUM('brouillon','publiee','archivee') NOT NULL DEFAULT 'brouillon' COMMENT 'État.',
  `idMembreAuteur` BIGINT UNSIGNED NOT NULL COMMENT 'Auteur.',
  `datePublication` DATETIME(3) NULL COMMENT 'Publication.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idVersionPage`),
  KEY `idxVersionsPagesIdPageContenuLangueStatut` (`idPageContenu`, `langue`, `statut`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Versions d''une page, par langue.';

CREATE TABLE `questionsFaq` (
  `idQuestionFaq` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `langue` CHAR(2) NOT NULL DEFAULT 'fr' COMMENT 'Langue.',
  `categorie` VARCHAR(40) NULL COMMENT 'Catégorie.',
  `question` VARCHAR(255) NOT NULL COMMENT 'Question.',
  `reponse` TEXT NOT NULL COMMENT 'Réponse.',
  `ordreAffichage` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Ordre.',
  `estPubliee` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Visible.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idQuestionFaq`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Questions fréquentes de la landing page et de l''assistance.';

-- =============================================================================
-- Configuration
-- =============================================================================

CREATE TABLE `parametres` (
  `idParametre` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `cle` VARCHAR(80) NOT NULL COMMENT 'Clé unique (frais.achat.pourcentage).',
  `portee` VARCHAR(10) NOT NULL DEFAULT 'global' COMMENT 'global ou code pays (cd) pour une valeur propre à un pays.',
  `valeur` JSON NOT NULL COMMENT 'Valeur typée.',
  `typeValeur` ENUM('nombre','texte','booleen','duree','montant','pourcentage','json') NOT NULL COMMENT 'Type, pour l''écran d''édition.',
  `unite` VARCHAR(10) NULL COMMENT 'Unité affichée (USD, min, %).',
  `groupe` VARCHAR(40) NOT NULL COMMENT 'Écran de réglage (frais, limites, securite, sessions...).',
  `libelle` VARCHAR(160) NOT NULL COMMENT 'Nom affiché.',
  `description` VARCHAR(255) NULL COMMENT 'Aide affichée sous le réglage.',
  `estSensible` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Exige une seconde approbation.',
  `estPublic` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Exposé aux clients par /v1/config/public.',
  `version` INT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Numéro de version courant.',
  `dateEffet` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Application de la valeur courante.',
  `idMembreModificateur` BIGINT UNSIGNED NULL COMMENT 'Dernier membre à l''origine du changement.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idParametre`),
  UNIQUE KEY `uqParametresClePortee` (`cle`, `portee`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Valeur courante de chaque règle (frais, limites, délais, sessions, assistance, maintenance, versions minimales).';

CREATE TABLE `modificationsParametres` (
  `idModificationParametre` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idParametre` BIGINT UNSIGNED NULL COMMENT 'Paramètre modifié. Vide quand la demande porte sur une autre table.',
  `entite` VARCHAR(40) NOT NULL DEFAULT 'parametres' COMMENT 'Table modifiée (parametres, devises, pays, cryptoReseaux).',
  `idEntite` BIGINT UNSIGNED NULL COMMENT 'Ligne modifiée. Vide pour une création qui n''est pas encore appliquée.',
  `nature` ENUM('modification','creation') NOT NULL DEFAULT 'modification' COMMENT 'Changement de valeurs ou nouvelle ligne.',
  `section` VARCHAR(40) NOT NULL COMMENT 'Écran de réglage d''où vient la demande (tauxFrais, reglesLimites).',
  `libelle` VARCHAR(160) NOT NULL COMMENT 'Nom du réglage au moment de la demande.',
  `ancienneValeur` JSON NOT NULL COMMENT 'Champs et valeurs avant. Vide pour une création.',
  `nouvelleValeur` JSON NOT NULL COMMENT 'Champs et valeurs demandés.',
  `motif` VARCHAR(255) NOT NULL COMMENT 'Motif, obligatoire.',
  `statut` ENUM('enAttente','approuvee','refusee','appliquee','annulee') NOT NULL DEFAULT 'enAttente' COMMENT 'État.',
  `dateEffet` DATETIME(3) NULL COMMENT 'Application souhaitée.',
  `idMembreDemandeur` BIGINT UNSIGNED NOT NULL COMMENT 'Membre qui demande.',
  `idMembreApprobateur` BIGINT UNSIGNED NULL COMMENT 'Membre qui approuve ou refuse.',
  `motifRefus` VARCHAR(255) NULL COMMENT 'Motif du refus.',
  `idModificationRestauree` BIGINT UNSIGNED NULL COMMENT 'Modification annulée par cette restauration.',
  `dateDecision` DATETIME(3) NULL COMMENT 'Décision.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idModificationParametre`),
  KEY `idxModificationsParametresEntiteIdEntite` (`entite`, `idEntite`),
  KEY `idxModificationsParametresStatutDateCreation` (`statut`, `dateCreation`),
  CONSTRAINT `chkModificationsParametres1` CHECK (idMembreApprobateur IS NULL OR idMembreApprobateur <> idMembreDemandeur),
  CONSTRAINT `chkModificationsParametres2` CHECK ((`entite` = 'parametres') = (`idParametre` IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Demandes de modification des paramètres et des référentiels, approbation et historique, avec retour arrière possible.';

-- =============================================================================
-- Équipe, rôles et permissions
-- =============================================================================

CREATE TABLE `roles` (
  `idRole` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `code` VARCHAR(40) NOT NULL COMMENT 'Code (superAdministrateur, finance).',
  `nom` VARCHAR(80) NOT NULL COMMENT 'Nom affiché.',
  `description` VARCHAR(255) NOT NULL COMMENT 'Périmètre.',
  `estSysteme` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Rôle fourni d''origine, non supprimable.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idRole`),
  UNIQUE KEY `uqRolesCode` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Rôles du back-office.';

CREATE TABLE `permissions` (
  `idPermission` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `code` VARCHAR(60) NOT NULL COMMENT 'Code (retraits.validerNiveau2).',
  `module` VARCHAR(40) NOT NULL COMMENT 'Module (retraits).',
  `libelle` VARCHAR(160) NOT NULL COMMENT 'Description.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idPermission`),
  UNIQUE KEY `uqPermissionsCode` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Actions autorisables, une par écran ou par action.';

CREATE TABLE `rolesPermissions` (
  `idRolePermission` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idRole` BIGINT UNSIGNED NOT NULL COMMENT 'Rôle.',
  `idPermission` BIGINT UNSIGNED NOT NULL COMMENT 'Permission.',
  `niveau` ENUM('complet','lecture') NOT NULL DEFAULT 'complet' COMMENT 'Accès complet ou lecture seule.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idRolePermission`),
  UNIQUE KEY `uqRolesPermissionsIdRoleIdPermission` (`idRole`, `idPermission`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Permissions de chaque rôle (matrice des rôles).';

CREATE TABLE `membresEquipe` (
  `idMembre` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `nomComplet` VARCHAR(160) NOT NULL COMMENT 'Nom.',
  `email` VARCHAR(190) NOT NULL COMMENT 'Email professionnel.',
  `telephone` VARCHAR(20) NULL COMMENT 'Téléphone.',
  `idRole` BIGINT UNSIGNED NOT NULL COMMENT 'Rôle.',
  `motDePasseHash` VARCHAR(255) NULL COMMENT 'Mot de passe haché (argon2id).',
  `dateModificationMotDePasse` DATETIME(3) NULL COMMENT 'Dernier changement de mot de passe. Vide s''il n''a jamais changé.',
  `totpSecretChiffre` VARBINARY(255) NULL COMMENT 'Secret TOTP chiffré. Obligatoire pour accéder au back-office.',
  `dateActivationTotp` DATETIME(3) NULL COMMENT 'Activation de la validation en deux étapes.',
  `dernierPasTotp` BIGINT UNSIGNED NULL COMMENT 'Dernier intervalle de 30 s utilisé, pour refuser un code déjà employé.',
  `statut` ENUM('invite','actif','suspendu','desactive') NOT NULL DEFAULT 'invite' COMMENT 'État.',
  `langue` CHAR(2) NOT NULL DEFAULT 'fr' COMMENT 'Langue.',
  `theme` ENUM('systeme','clair','sombre') NOT NULL DEFAULT 'systeme' COMMENT 'Thème.',
  `idMembreInvitant` BIGINT UNSIGNED NULL COMMENT 'Membre qui a invité.',
  `dateDerniereConnexion` DATETIME(3) NULL COMMENT 'Dernière connexion.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idMembre`),
  UNIQUE KEY `uqMembresEquipeEmail` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Membres de l''équipe Congo Exchange.';

CREATE TABLE `invitationsEquipe` (
  `idInvitation` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `email` VARCHAR(190) NOT NULL COMMENT 'Email invité.',
  `nomComplet` VARCHAR(160) NOT NULL COMMENT 'Nom.',
  `idRole` BIGINT UNSIGNED NOT NULL COMMENT 'Rôle attribué.',
  `jetonHash` CHAR(64) NOT NULL COMMENT 'Jeton du lien, haché.',
  `idMembreInvitant` BIGINT UNSIGNED NOT NULL COMMENT 'Membre qui invite.',
  `idMembreCree` BIGINT UNSIGNED NULL COMMENT 'Compte créé à l''acceptation.',
  `statut` ENUM('envoyee','acceptee','expiree','revoquee') NOT NULL DEFAULT 'envoyee' COMMENT 'État.',
  `dateExpiration` DATETIME(3) NOT NULL COMMENT 'Expiration (48 h par défaut).',
  `dateAcceptation` DATETIME(3) NULL COMMENT 'Acceptation.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idInvitation`),
  UNIQUE KEY `uqInvitationsEquipeJetonHash` (`jetonHash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Invitations envoyées aux futurs membres.';

CREATE TABLE `preferencesNotificationsEquipe` (
  `idPreferenceEquipe` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idMembre` BIGINT UNSIGNED NOT NULL COMMENT 'Membre.',
  `code` VARCHAR(60) NOT NULL COMMENT 'Événement (nouvelOrdre, ordreEnRetard, resumeQuotidien).',
  `parApplication` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Dans le back-office.',
  `parEmail` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Email.',
  `parWhatsapp` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'WhatsApp.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idPreferenceEquipe`),
  UNIQUE KEY `uqPreferencesNotificationsEquipeIdMembreCode` (`idMembre`, `code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Notifications choisies par chaque membre.';

CREATE TABLE `notesInternes` (
  `idNoteInterne` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `idMembre` BIGINT UNSIGNED NOT NULL COMMENT 'Auteur.',
  `contenu` TEXT NOT NULL COMMENT 'Note.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idNoteInterne`),
  KEY `idxNotesInternesIdUtilisateurDateCreation` (`idUtilisateur`, `dateCreation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Notes de l''équipe sur un client.';

-- =============================================================================
-- Journal d'audit
-- =============================================================================

CREATE TABLE `evenementsAudit` (
  `idEvenementAudit` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `acteur` ENUM('membre','client','systeme') NOT NULL COMMENT 'Type d''acteur.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre auteur.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client auteur.',
  `action` VARCHAR(80) NOT NULL COMMENT 'Code de l''action (frais.modifier, ordre.valider).',
  `entite` VARCHAR(60) NOT NULL COMMENT 'Table concernée.',
  `idEntite` BIGINT UNSIGNED NULL COMMENT 'Identifiant de la ligne concernée.',
  `valeurAvant` JSON NULL COMMENT 'Valeur avant.',
  `valeurApres` JSON NULL COMMENT 'Valeur après.',
  `motif` VARCHAR(255) NULL COMMENT 'Motif saisi.',
  `idMembreApprobateur` BIGINT UNSIGNED NULL COMMENT 'Membre qui a approuvé, le cas échéant.',
  `adresseIp` VARCHAR(45) NULL COMMENT 'Adresse IP.',
  `appareil` VARCHAR(160) NULL COMMENT 'Navigateur et système.',
  `idRequete` VARCHAR(40) NULL COMMENT 'Identifiant de requête, relié aux journaux et aux traces.',
  `empreintePrecedente` CHAR(64) NULL COMMENT 'Empreinte de l''entrée précédente.',
  `empreinte` CHAR(64) NOT NULL COMMENT 'SHA-256 de cette entrée et de l''empreinte précédente.',
  `dateAction` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de l''action (UTC).',
  PRIMARY KEY (`idEvenementAudit`),
  UNIQUE KEY `uqEvenementsAuditEmpreinte` (`empreinte`),
  KEY `idxEvenementsAuditEntiteIdEntite` (`entite`, `idEntite`),
  KEY `idxEvenementsAuditIdMembreDateAction` (`idMembre`, `dateAction`),
  KEY `idxEvenementsAuditActionDateAction` (`action`, `dateAction`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Entrées du journal d''audit.';

-- =============================================================================
-- Supervision et exploitation
-- =============================================================================

CREATE TABLE `reglesAlerte` (
  `idRegleAlerte` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `nom` VARCHAR(120) NOT NULL COMMENT 'Nom.',
  `metrique` VARCHAR(80) NOT NULL COMMENT 'Mesure surveillée (api.tauxErreur).',
  `operateur` ENUM('superieur','inferieur') NOT NULL COMMENT 'Sens de comparaison.',
  `seuil` DECIMAL(18,4) NOT NULL COMMENT 'Seuil.',
  `dureeMinutes` SMALLINT UNSIGNED NOT NULL DEFAULT 5 COMMENT 'Durée pendant laquelle la condition doit durer.',
  `canaux` SET('email','whatsapp','backoffice') NOT NULL COMMENT 'Canaux d''alerte.',
  `gravite` ENUM('basse','moyenne','haute') NOT NULL DEFAULT 'moyenne' COMMENT 'Gravité de l''incident créé.',
  `estActive` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Règle active.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idRegleAlerte`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Règles d''alerte réglables (écran Alertes et incidents).';

CREATE TABLE `incidents` (
  `idIncident` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `reference` VARCHAR(20) NOT NULL COMMENT 'Référence (INC-014).',
  `titre` VARCHAR(160) NOT NULL COMMENT 'Titre.',
  `service` VARCHAR(60) NOT NULL COMMENT 'Service touché.',
  `gravite` ENUM('basse','moyenne','haute') NOT NULL COMMENT 'Gravité.',
  `statut` ENUM('ouvert','enObservation','resolu') NOT NULL DEFAULT 'ouvert' COMMENT 'État.',
  `idRegleAlerte` BIGINT UNSIGNED NULL COMMENT 'Règle déclenchée.',
  `idMembreResponsable` BIGINT UNSIGNED NULL COMMENT 'Responsable.',
  `dateResolution` DATETIME(3) NULL COMMENT 'Résolution.',
  `dateOuverture` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date d''ouverture de l''incident (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idIncident`),
  UNIQUE KEY `uqIncidentsReference` (`reference`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Incidents ouverts automatiquement ou à la main.';

CREATE TABLE `etapesIncidents` (
  `idEtapeIncident` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idIncident` BIGINT UNSIGNED NOT NULL COMMENT 'Incident.',
  `description` VARCHAR(255) NOT NULL COMMENT 'Étape.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Auteur.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idEtapeIncident`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Frise d''un incident.';

CREATE TABLE `tachesPlanifiees` (
  `idTachePlanifiee` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `code` VARCHAR(60) NOT NULL COMMENT 'Code (rates.refresh).',
  `description` VARCHAR(160) NOT NULL COMMENT 'Rôle de la tâche.',
  `frequence` VARCHAR(60) NOT NULL COMMENT 'Expression cron ou intervalle.',
  `estActive` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Active.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idTachePlanifiee`),
  UNIQUE KEY `uqTachesPlanifieesCode` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Tâches récurrentes de l''API (cours, expiration des ordres, scan des dépôts...).';

CREATE TABLE `executionsTaches` (
  `idExecutionTache` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idTachePlanifiee` BIGINT UNSIGNED NOT NULL COMMENT 'Tâche.',
  `statut` ENUM('enCours','reussie','echouee') NOT NULL COMMENT 'Résultat.',
  `dureeMs` INT UNSIGNED NULL COMMENT 'Durée.',
  `erreur` VARCHAR(500) NULL COMMENT 'Erreur.',
  `dateDebut` DATETIME(3) NOT NULL COMMENT 'Début.',
  `dateFin` DATETIME(3) NULL COMMENT 'Fin.',
  PRIMARY KEY (`idExecutionTache`),
  KEY `idxExecutionsTachesIdTachePlanifieeDateDebut` (`idTachePlanifiee`, `dateDebut`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Exécutions des tâches planifiées.';

CREATE TABLE `groupesErreurs` (
  `idGroupeErreur` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `empreinte` CHAR(64) NOT NULL COMMENT 'Empreinte de regroupement.',
  `titre` VARCHAR(255) NOT NULL COMMENT 'Message d''erreur.',
  `application` ENUM('api','web','android','ios','worker') NOT NULL COMMENT 'Origine.',
  `versionApplication` VARCHAR(20) NULL COMMENT 'Version touchée.',
  `nombreOccurrences` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Occurrences.',
  `nombreUtilisateurs` INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Clients touchés.',
  `statut` ENUM('nonResolue','resolue','ignoree') NOT NULL DEFAULT 'nonResolue' COMMENT 'État.',
  `idMembreAssigne` BIGINT UNSIGNED NULL COMMENT 'Membre en charge.',
  `datePremiereOccurrence` DATETIME(3) NOT NULL COMMENT 'Première occurrence.',
  `dateDerniereOccurrence` DATETIME(3) NOT NULL COMMENT 'Dernière occurrence.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idGroupeErreur`),
  UNIQUE KEY `uqGroupesErreursEmpreinte` (`empreinte`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Erreurs regroupées par empreinte, avec leur suivi par l''équipe technique.';

CREATE TABLE `evenementsSecurite` (
  `idEvenementSecurite` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `type` ENUM('rafaleEchecs','nouvelAppareil','inscriptionsSerie','connexionHorsHoraires','limiteDepassee','autre') NOT NULL COMMENT 'Nature.',
  `gravite` ENUM('basse','moyenne','haute') NOT NULL COMMENT 'Gravité.',
  `idUtilisateur` BIGINT UNSIGNED NULL COMMENT 'Client concerné.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre concerné.',
  `adresseIp` VARCHAR(45) NULL COMMENT 'Adresse IP.',
  `details` JSON NULL COMMENT 'Détails.',
  `statut` ENUM('aExaminer','examine','ignore') NOT NULL DEFAULT 'aExaminer' COMMENT 'État.',
  `idMembreExaminateur` BIGINT UNSIGNED NULL COMMENT 'Examinateur.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  `dateModification` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT 'Date de la dernière modification (UTC).',
  PRIMARY KEY (`idEvenementSecurite`),
  KEY `idxEvenementsSecuriteStatutDateCreation` (`statut`, `dateCreation`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Événements de sécurité à examiner (rafales d''échecs, nouvel appareil, inscriptions en série).';

CREATE TABLE `adressesIpBloquees` (
  `idBlocageIp` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `adresseIp` VARCHAR(45) NOT NULL COMMENT 'Adresse ou plage.',
  `motif` ENUM('forceBrute','limiteDepassee','manuel') NOT NULL COMMENT 'Motif.',
  `idMembre` BIGINT UNSIGNED NULL COMMENT 'Membre, pour un blocage manuel.',
  `dateExpiration` DATETIME(3) NULL COMMENT 'Fin du blocage. Vide pour un blocage permanent.',
  `dateDeblocage` DATETIME(3) NULL COMMENT 'Déblocage manuel.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idBlocageIp`),
  KEY `idxAdressesIpBloqueesAdresseIpDateExpiration` (`adresseIp`, `dateExpiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Adresses IP bloquées automatiquement ou à la main.';

CREATE TABLE `versionsApplications` (
  `idVersionApplication` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `application` ENUM('api','web','android','ios') NOT NULL COMMENT 'Application.',
  `numeroVersion` VARCHAR(20) NOT NULL COMMENT 'Version (2.0.1).',
  `commit` VARCHAR(40) NULL COMMENT 'Commit ou numéro de build.',
  `statut` ENUM('deployee','annulee') NOT NULL DEFAULT 'deployee' COMMENT 'État.',
  `notes` TEXT NULL COMMENT 'Nouveautés.',
  `dateDeploiement` DATETIME(3) NOT NULL COMMENT 'Déploiement.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idVersionApplication`),
  UNIQUE KEY `uqVersionsApplicationsApplicationNumeroVersion` (`application`, `numeroVersion`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Versions déployées de l''API, du web et des applications mobiles.';

CREATE TABLE `statistiquesJournalieres` (
  `idStatistique` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `dateJour` DATE NOT NULL COMMENT 'Jour.',
  `indicateur` VARCHAR(60) NOT NULL COMMENT 'Indicateur (volumeAchatsUsd, inscriptions).',
  `dimension` VARCHAR(60) NOT NULL DEFAULT 'tout' COMMENT 'Découpage (pays:cd, plateforme:android) ou tout.',
  `valeur` DECIMAL(24,6) NOT NULL COMMENT 'Valeur.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idStatistique`),
  UNIQUE KEY `uqStatistiquesJournalieresDateJourIndicateurDimension` (`dateJour`, `indicateur`, `dimension`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Indicateurs agrégés par jour pour le tableau de bord, les rapports et l''analytique.';

CREATE TABLE `verrous` (
  `code` VARCHAR(40) NOT NULL COMMENT 'Ressource à traiter une transaction à la fois (audit).',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Lignes verrouillées par SELECT ... FOR UPDATE pour mettre en série des traitements.';

-- =============================================================================
-- Données personnelles et exports
-- =============================================================================

CREATE TABLE `exportsDonnees` (
  `idExportDonnees` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `statut` ENUM('demande','enCours','pret','expire') NOT NULL DEFAULT 'demande' COMMENT 'État.',
  `idFichier` BIGINT UNSIGNED NULL COMMENT 'Fichier ZIP produit.',
  `datePret` DATETIME(3) NULL COMMENT 'Fichier disponible.',
  `dateExpiration` DATETIME(3) NULL COMMENT 'Fin du lien (7 jours).',
  `dateDemande` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de la demande (UTC).',
  PRIMARY KEY (`idExportDonnees`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Exports des données d''un client.';

CREATE TABLE `demandesSuppression` (
  `idDemandeSuppression` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idUtilisateur` BIGINT UNSIGNED NOT NULL COMMENT 'Client.',
  `statut` ENUM('demandee','confirmee','effectuee','annulee') NOT NULL DEFAULT 'demandee' COMMENT 'État.',
  `dateConfirmation` DATETIME(3) NULL COMMENT 'Confirmation par code.',
  `dateEffacementPrevue` DATETIME(3) NULL COMMENT 'Effacement prévu des données sans obligation légale.',
  `dateEffacement` DATETIME(3) NULL COMMENT 'Effacement effectué.',
  `dateDemande` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de la demande (UTC).',
  PRIMARY KEY (`idDemandeSuppression`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Demandes de suppression de compte.';

CREATE TABLE `exportsRapports` (
  `idExportRapport` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Identifiant interne, auto-incrémenté.',
  `idMembre` BIGINT UNSIGNED NOT NULL COMMENT 'Membre.',
  `type` VARCHAR(60) NOT NULL COMMENT 'Type de rapport.',
  `parametres` JSON NULL COMMENT 'Filtres utilisés.',
  `format` ENUM('csv','pdf','xlsx') NOT NULL COMMENT 'Format.',
  `statut` ENUM('enCours','pret','echoue') NOT NULL DEFAULT 'enCours' COMMENT 'État.',
  `idFichier` BIGINT UNSIGNED NULL COMMENT 'Fichier produit.',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`idExportRapport`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Exports demandés par l''équipe (ordres du mois, synthèse financière).';

-- =============================================================================
-- Clés étrangères
-- =============================================================================
ALTER TABLE `pays` ADD CONSTRAINT `fkPaysIdDeviseLocale` FOREIGN KEY (`idDeviseLocale`) REFERENCES `devises` (`idDevise`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `tauxChange` ADD CONSTRAINT `fkTauxChangeIdDevise` FOREIGN KEY (`idDevise`) REFERENCES `devises` (`idDevise`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `tauxChange` ADD CONSTRAINT `fkTauxChangeIdMembreAuteur` FOREIGN KEY (`idMembreAuteur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `operateursPays` ADD CONSTRAINT `fkOperateursPaysIdPays` FOREIGN KEY (`idPays`) REFERENCES `pays` (`idPays`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `operateursPays` ADD CONSTRAINT `fkOperateursPaysIdOperateur` FOREIGN KEY (`idOperateur`) REFERENCES `operateursMobileMoney` (`idOperateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `comptesMarchands` ADD CONSTRAINT `fkComptesMarchandsIdOperateurPays` FOREIGN KEY (`idOperateurPays`) REFERENCES `operateursPays` (`idOperateurPays`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `cryptoReseaux` ADD CONSTRAINT `fkCryptoReseauxIdCrypto` FOREIGN KEY (`idCrypto`) REFERENCES `cryptomonnaies` (`idCrypto`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `cryptoReseaux` ADD CONSTRAINT `fkCryptoReseauxIdReseau` FOREIGN KEY (`idReseau`) REFERENCES `reseaux` (`idReseau`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `adressesReserve` ADD CONSTRAINT `fkAdressesReserveIdCryptoReseau` FOREIGN KEY (`idCryptoReseau`) REFERENCES `cryptoReseaux` (`idCryptoReseau`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `coursCrypto` ADD CONSTRAINT `fkCoursCryptoIdCrypto` FOREIGN KEY (`idCrypto`) REFERENCES `cryptomonnaies` (`idCrypto`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `utilisateurs` ADD CONSTRAINT `fkUtilisateursIdPays` FOREIGN KEY (`idPays`) REFERENCES `pays` (`idPays`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `utilisateurs` ADD CONSTRAINT `fkUtilisateursIdParrain` FOREIGN KEY (`idParrain`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `comptesMobileMoney` ADD CONSTRAINT `fkComptesMobileMoneyIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `comptesMobileMoney` ADD CONSTRAINT `fkComptesMobileMoneyIdOperateurPays` FOREIGN KEY (`idOperateurPays`) REFERENCES `operateursPays` (`idOperateurPays`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `adressesEnregistrees` ADD CONSTRAINT `fkAdressesEnregistreesIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `adressesEnregistrees` ADD CONSTRAINT `fkAdressesEnregistreesIdCryptoReseau` FOREIGN KEY (`idCryptoReseau`) REFERENCES `cryptoReseaux` (`idCryptoReseau`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `adressesDepotClients` ADD CONSTRAINT `fkAdressesDepotClientsIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `adressesDepotClients` ADD CONSTRAINT `fkAdressesDepotClientsIdCryptoReseau` FOREIGN KEY (`idCryptoReseau`) REFERENCES `cryptoReseaux` (`idCryptoReseau`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `favoris` ADD CONSTRAINT `fkFavorisIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `favoris` ADD CONSTRAINT `fkFavorisIdCrypto` FOREIGN KEY (`idCrypto`) REFERENCES `cryptomonnaies` (`idCrypto`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `appareils` ADD CONSTRAINT `fkAppareilsIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `sessions` ADD CONSTRAINT `fkSessionsIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `sessions` ADD CONSTRAINT `fkSessionsIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `sessions` ADD CONSTRAINT `fkSessionsIdAppareil` FOREIGN KEY (`idAppareil`) REFERENCES `appareils` (`idAppareil`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `tentativesConnexion` ADD CONSTRAINT `fkTentativesConnexionIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `tentativesConnexion` ADD CONSTRAINT `fkTentativesConnexionIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `codesVerification` ADD CONSTRAINT `fkCodesVerificationIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `codesVerification` ADD CONSTRAINT `fkCodesVerificationIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `codesSecours` ADD CONSTRAINT `fkCodesSecoursIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `codesSecours` ADD CONSTRAINT `fkCodesSecoursIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `preferencesNotifications` ADD CONSTRAINT `fkPreferencesNotificationsIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `consentements` ADD CONSTRAINT `fkConsentementsIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `fichiers` ADD CONSTRAINT `fkFichiersIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `fichiers` ADD CONSTRAINT `fkFichiersIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `verificationsIdentite` ADD CONSTRAINT `fkVerificationsIdentiteIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `verificationsIdentite` ADD CONSTRAINT `fkVerificationsIdentiteIdPaysDocument` FOREIGN KEY (`idPaysDocument`) REFERENCES `pays` (`idPays`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `verificationsIdentite` ADD CONSTRAINT `fkVerificationsIdentiteIdMembreExaminateur` FOREIGN KEY (`idMembreExaminateur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `documentsVerification` ADD CONSTRAINT `fkDocumentsVerificationIdVerificationIdentite` FOREIGN KEY (`idVerificationIdentite`) REFERENCES `verificationsIdentite` (`idVerificationIdentite`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `documentsVerification` ADD CONSTRAINT `fkDocumentsVerificationIdFichier` FOREIGN KEY (`idFichier`) REFERENCES `fichiers` (`idFichier`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `operations` ADD CONSTRAINT `fkOperationsIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `operations` ADD CONSTRAINT `fkOperationsIdCrypto` FOREIGN KEY (`idCrypto`) REFERENCES `cryptomonnaies` (`idCrypto`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `operations` ADD CONSTRAINT `fkOperationsIdCryptoReseau` FOREIGN KEY (`idCryptoReseau`) REFERENCES `cryptoReseaux` (`idCryptoReseau`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `operations` ADD CONSTRAINT `fkOperationsIdMembreAssigne` FOREIGN KEY (`idMembreAssigne`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsAchats` ADD CONSTRAINT `fkDetailsAchatsIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `detailsAchats` ADD CONSTRAINT `fkDetailsAchatsIdCompteMobileMoney` FOREIGN KEY (`idCompteMobileMoney`) REFERENCES `comptesMobileMoney` (`idCompteMobileMoney`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsAchats` ADD CONSTRAINT `fkDetailsAchatsIdCompteMarchand` FOREIGN KEY (`idCompteMarchand`) REFERENCES `comptesMarchands` (`idCompteMarchand`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsAchats` ADD CONSTRAINT `fkDetailsAchatsIdFichierPreuve` FOREIGN KEY (`idFichierPreuve`) REFERENCES `fichiers` (`idFichier`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsVentes` ADD CONSTRAINT `fkDetailsVentesIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `detailsVentes` ADD CONSTRAINT `fkDetailsVentesIdCompteMobileMoney` FOREIGN KEY (`idCompteMobileMoney`) REFERENCES `comptesMobileMoney` (`idCompteMobileMoney`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsVentes` ADD CONSTRAINT `fkDetailsVentesIdCompteMarchand` FOREIGN KEY (`idCompteMarchand`) REFERENCES `comptesMarchands` (`idCompteMarchand`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsVentes` ADD CONSTRAINT `fkDetailsVentesIdFichierPreuve` FOREIGN KEY (`idFichierPreuve`) REFERENCES `fichiers` (`idFichier`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsConversions` ADD CONSTRAINT `fkDetailsConversionsIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `detailsConversions` ADD CONSTRAINT `fkDetailsConversionsIdCryptoCible` FOREIGN KEY (`idCryptoCible`) REFERENCES `cryptomonnaies` (`idCrypto`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsEnvois` ADD CONSTRAINT `fkDetailsEnvoisIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `detailsEnvois` ADD CONSTRAINT `fkDetailsEnvoisIdUtilisateurDestinataire` FOREIGN KEY (`idUtilisateurDestinataire`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsEnvois` ADD CONSTRAINT `fkDetailsEnvoisIdMembreControle` FOREIGN KEY (`idMembreControle`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsDepots` ADD CONSTRAINT `fkDetailsDepotsIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `detailsDepots` ADD CONSTRAINT `fkDetailsDepotsIdAdresseDepot` FOREIGN KEY (`idAdresseDepot`) REFERENCES `adressesDepotClients` (`idAdresseDepot`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsRetraits` ADD CONSTRAINT `fkDetailsRetraitsIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `detailsRetraits` ADD CONSTRAINT `fkDetailsRetraitsIdAdresseEnregistree` FOREIGN KEY (`idAdresseEnregistree`) REFERENCES `adressesEnregistrees` (`idAdresseEnregistree`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `detailsRetraits` ADD CONSTRAINT `fkDetailsRetraitsIdMembreValidation1` FOREIGN KEY (`idMembreValidation1`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `detailsRetraits` ADD CONSTRAINT `fkDetailsRetraitsIdMembreValidation2` FOREIGN KEY (`idMembreValidation2`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `etapesOperations` ADD CONSTRAINT `fkEtapesOperationsIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `etapesOperations` ADD CONSTRAINT `fkEtapesOperationsIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `controlesOperations` ADD CONSTRAINT `fkControlesOperationsIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `controlesOperations` ADD CONSTRAINT `fkControlesOperationsIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `comptesRegistre` ADD CONSTRAINT `fkComptesRegistreIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `comptesRegistre` ADD CONSTRAINT `fkComptesRegistreIdCrypto` FOREIGN KEY (`idCrypto`) REFERENCES `cryptomonnaies` (`idCrypto`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `comptesRegistre` ADD CONSTRAINT `fkComptesRegistreIdCompteMarchand` FOREIGN KEY (`idCompteMarchand`) REFERENCES `comptesMarchands` (`idCompteMarchand`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `comptesRegistre` ADD CONSTRAINT `fkComptesRegistreIdAdresseReserve` FOREIGN KEY (`idAdresseReserve`) REFERENCES `adressesReserve` (`idAdresseReserve`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `transactionsRegistre` ADD CONSTRAINT `fkTransactionsRegistreIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `transactionsRegistre` ADD CONSTRAINT `fkTransactionsRegistreIdAjustementSolde` FOREIGN KEY (`idAjustementSolde`) REFERENCES `ajustementsSolde` (`idAjustementSolde`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `transactionsRegistre` ADD CONSTRAINT `fkTransactionsRegistreIdRemboursement` FOREIGN KEY (`idRemboursement`) REFERENCES `remboursements` (`idRemboursement`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `transactionsRegistre` ADD CONSTRAINT `fkTransactionsRegistreIdParrainage` FOREIGN KEY (`idParrainage`) REFERENCES `parrainages` (`idParrainage`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ecrituresRegistre` ADD CONSTRAINT `fkEcrituresRegistreIdTransactionRegistre` FOREIGN KEY (`idTransactionRegistre`) REFERENCES `transactionsRegistre` (`idTransactionRegistre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ecrituresRegistre` ADD CONSTRAINT `fkEcrituresRegistreIdCompteRegistre` FOREIGN KEY (`idCompteRegistre`) REFERENCES `comptesRegistre` (`idCompteRegistre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `soldesComptes` ADD CONSTRAINT `fkSoldesComptesIdCompteRegistre` FOREIGN KEY (`idCompteRegistre`) REFERENCES `comptesRegistre` (`idCompteRegistre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `parrainages` ADD CONSTRAINT `fkParrainagesIdParrain` FOREIGN KEY (`idParrain`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `parrainages` ADD CONSTRAINT `fkParrainagesIdFilleul` FOREIGN KEY (`idFilleul`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `litiges` ADD CONSTRAINT `fkLitigesIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `litiges` ADD CONSTRAINT `fkLitigesIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `litiges` ADD CONSTRAINT `fkLitigesIdMembreAssigne` FOREIGN KEY (`idMembreAssigne`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `piecesLitiges` ADD CONSTRAINT `fkPiecesLitigesIdLitige` FOREIGN KEY (`idLitige`) REFERENCES `litiges` (`idLitige`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `piecesLitiges` ADD CONSTRAINT `fkPiecesLitigesIdFichier` FOREIGN KEY (`idFichier`) REFERENCES `fichiers` (`idFichier`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `remboursements` ADD CONSTRAINT `fkRemboursementsIdLitige` FOREIGN KEY (`idLitige`) REFERENCES `litiges` (`idLitige`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `remboursements` ADD CONSTRAINT `fkRemboursementsIdCompteMobileMoney` FOREIGN KEY (`idCompteMobileMoney`) REFERENCES `comptesMobileMoney` (`idCompteMobileMoney`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `remboursements` ADD CONSTRAINT `fkRemboursementsIdCompteMarchand` FOREIGN KEY (`idCompteMarchand`) REFERENCES `comptesMarchands` (`idCompteMarchand`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `remboursements` ADD CONSTRAINT `fkRemboursementsIdCryptoReseau` FOREIGN KEY (`idCryptoReseau`) REFERENCES `cryptoReseaux` (`idCryptoReseau`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `remboursements` ADD CONSTRAINT `fkRemboursementsIdMembreProposant` FOREIGN KEY (`idMembreProposant`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `remboursements` ADD CONSTRAINT `fkRemboursementsIdMembreValidateur` FOREIGN KEY (`idMembreValidateur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ajustementsSolde` ADD CONSTRAINT `fkAjustementsSoldeIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ajustementsSolde` ADD CONSTRAINT `fkAjustementsSoldeIdCrypto` FOREIGN KEY (`idCrypto`) REFERENCES `cryptomonnaies` (`idCrypto`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ajustementsSolde` ADD CONSTRAINT `fkAjustementsSoldeIdFichierJustificatif` FOREIGN KEY (`idFichierJustificatif`) REFERENCES `fichiers` (`idFichier`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ajustementsSolde` ADD CONSTRAINT `fkAjustementsSoldeIdMembreDemandeur` FOREIGN KEY (`idMembreDemandeur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `ajustementsSolde` ADD CONSTRAINT `fkAjustementsSoldeIdMembreApprobateur` FOREIGN KEY (`idMembreApprobateur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `relevesOperateurs` ADD CONSTRAINT `fkRelevesOperateursIdCompteMarchand` FOREIGN KEY (`idCompteMarchand`) REFERENCES `comptesMarchands` (`idCompteMarchand`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `relevesOperateurs` ADD CONSTRAINT `fkRelevesOperateursIdFichier` FOREIGN KEY (`idFichier`) REFERENCES `fichiers` (`idFichier`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `relevesOperateurs` ADD CONSTRAINT `fkRelevesOperateursIdMembreImport` FOREIGN KEY (`idMembreImport`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `relevesOperateurs` ADD CONSTRAINT `fkRelevesOperateursIdMembreCloture` FOREIGN KEY (`idMembreCloture`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `lignesReleves` ADD CONSTRAINT `fkLignesRelevesIdReleve` FOREIGN KEY (`idReleve`) REFERENCES `relevesOperateurs` (`idReleve`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `lignesReleves` ADD CONSTRAINT `fkLignesRelevesIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `lignesReleves` ADD CONSTRAINT `fkLignesRelevesIdLitige` FOREIGN KEY (`idLitige`) REFERENCES `litiges` (`idLitige`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `tickets` ADD CONSTRAINT `fkTicketsIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `tickets` ADD CONSTRAINT `fkTicketsIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `tickets` ADD CONSTRAINT `fkTicketsIdMembreAssigne` FOREIGN KEY (`idMembreAssigne`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `messagesTickets` ADD CONSTRAINT `fkMessagesTicketsIdTicket` FOREIGN KEY (`idTicket`) REFERENCES `tickets` (`idTicket`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `messagesTickets` ADD CONSTRAINT `fkMessagesTicketsIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `piecesJointesTickets` ADD CONSTRAINT `fkPiecesJointesTicketsIdMessageTicket` FOREIGN KEY (`idMessageTicket`) REFERENCES `messagesTickets` (`idMessageTicket`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `piecesJointesTickets` ADD CONSTRAINT `fkPiecesJointesTicketsIdFichier` FOREIGN KEY (`idFichier`) REFERENCES `fichiers` (`idFichier`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `demandesContact` ADD CONSTRAINT `fkDemandesContactIdPays` FOREIGN KEY (`idPays`) REFERENCES `pays` (`idPays`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `demandesContact` ADD CONSTRAINT `fkDemandesContactIdMembreAssigne` FOREIGN KEY (`idMembreAssigne`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `notifications` ADD CONSTRAINT `fkNotificationsIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `notifications` ADD CONSTRAINT `fkNotificationsIdOperation` FOREIGN KEY (`idOperation`) REFERENCES `operations` (`idOperation`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `modelesMessages` ADD CONSTRAINT `fkModelesMessagesIdMembreModificateur` FOREIGN KEY (`idMembreModificateur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `envoisMessages` ADD CONSTRAINT `fkEnvoisMessagesIdModeleMessage` FOREIGN KEY (`idModeleMessage`) REFERENCES `modelesMessages` (`idModeleMessage`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `envoisMessages` ADD CONSTRAINT `fkEnvoisMessagesIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `envoisMessages` ADD CONSTRAINT `fkEnvoisMessagesIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `annonces` ADD CONSTRAINT `fkAnnoncesIdMembreAuteur` FOREIGN KEY (`idMembreAuteur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `versionsPages` ADD CONSTRAINT `fkVersionsPagesIdPageContenu` FOREIGN KEY (`idPageContenu`) REFERENCES `pagesContenu` (`idPageContenu`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `versionsPages` ADD CONSTRAINT `fkVersionsPagesIdMembreAuteur` FOREIGN KEY (`idMembreAuteur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `parametres` ADD CONSTRAINT `fkParametresIdMembreModificateur` FOREIGN KEY (`idMembreModificateur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `modificationsParametres` ADD CONSTRAINT `fkModificationsParametresIdParametre` FOREIGN KEY (`idParametre`) REFERENCES `parametres` (`idParametre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `modificationsParametres` ADD CONSTRAINT `fkModificationsParametresIdMembreDemandeur` FOREIGN KEY (`idMembreDemandeur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `modificationsParametres` ADD CONSTRAINT `fkModificationsParametresIdMembreApprobateur` FOREIGN KEY (`idMembreApprobateur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `modificationsParametres` ADD CONSTRAINT `fkModificationsParametresIdModificationRestauree` FOREIGN KEY (`idModificationRestauree`) REFERENCES `modificationsParametres` (`idModificationParametre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `rolesPermissions` ADD CONSTRAINT `fkRolesPermissionsIdRole` FOREIGN KEY (`idRole`) REFERENCES `roles` (`idRole`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `rolesPermissions` ADD CONSTRAINT `fkRolesPermissionsIdPermission` FOREIGN KEY (`idPermission`) REFERENCES `permissions` (`idPermission`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `membresEquipe` ADD CONSTRAINT `fkMembresEquipeIdRole` FOREIGN KEY (`idRole`) REFERENCES `roles` (`idRole`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `membresEquipe` ADD CONSTRAINT `fkMembresEquipeIdMembreInvitant` FOREIGN KEY (`idMembreInvitant`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `invitationsEquipe` ADD CONSTRAINT `fkInvitationsEquipeIdRole` FOREIGN KEY (`idRole`) REFERENCES `roles` (`idRole`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `invitationsEquipe` ADD CONSTRAINT `fkInvitationsEquipeIdMembreInvitant` FOREIGN KEY (`idMembreInvitant`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `invitationsEquipe` ADD CONSTRAINT `fkInvitationsEquipeIdMembreCree` FOREIGN KEY (`idMembreCree`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `preferencesNotificationsEquipe` ADD CONSTRAINT `fkPreferencesNotificationsEquipeIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `notesInternes` ADD CONSTRAINT `fkNotesInternesIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `notesInternes` ADD CONSTRAINT `fkNotesInternesIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `evenementsAudit` ADD CONSTRAINT `fkEvenementsAuditIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `evenementsAudit` ADD CONSTRAINT `fkEvenementsAuditIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `evenementsAudit` ADD CONSTRAINT `fkEvenementsAuditIdMembreApprobateur` FOREIGN KEY (`idMembreApprobateur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `incidents` ADD CONSTRAINT `fkIncidentsIdRegleAlerte` FOREIGN KEY (`idRegleAlerte`) REFERENCES `reglesAlerte` (`idRegleAlerte`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `incidents` ADD CONSTRAINT `fkIncidentsIdMembreResponsable` FOREIGN KEY (`idMembreResponsable`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `etapesIncidents` ADD CONSTRAINT `fkEtapesIncidentsIdIncident` FOREIGN KEY (`idIncident`) REFERENCES `incidents` (`idIncident`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `etapesIncidents` ADD CONSTRAINT `fkEtapesIncidentsIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `executionsTaches` ADD CONSTRAINT `fkExecutionsTachesIdTachePlanifiee` FOREIGN KEY (`idTachePlanifiee`) REFERENCES `tachesPlanifiees` (`idTachePlanifiee`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `groupesErreurs` ADD CONSTRAINT `fkGroupesErreursIdMembreAssigne` FOREIGN KEY (`idMembreAssigne`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `evenementsSecurite` ADD CONSTRAINT `fkEvenementsSecuriteIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `evenementsSecurite` ADD CONSTRAINT `fkEvenementsSecuriteIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE SET NULL ON UPDATE RESTRICT;
ALTER TABLE `evenementsSecurite` ADD CONSTRAINT `fkEvenementsSecuriteIdMembreExaminateur` FOREIGN KEY (`idMembreExaminateur`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `adressesIpBloquees` ADD CONSTRAINT `fkAdressesIpBloqueesIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `exportsDonnees` ADD CONSTRAINT `fkExportsDonneesIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE `exportsDonnees` ADD CONSTRAINT `fkExportsDonneesIdFichier` FOREIGN KEY (`idFichier`) REFERENCES `fichiers` (`idFichier`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `demandesSuppression` ADD CONSTRAINT `fkDemandesSuppressionIdUtilisateur` FOREIGN KEY (`idUtilisateur`) REFERENCES `utilisateurs` (`idUtilisateur`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `exportsRapports` ADD CONSTRAINT `fkExportsRapportsIdMembre` FOREIGN KEY (`idMembre`) REFERENCES `membresEquipe` (`idMembre`) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE `exportsRapports` ADD CONSTRAINT `fkExportsRapportsIdFichier` FOREIGN KEY (`idFichier`) REFERENCES `fichiers` (`idFichier`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- =============================================================================
-- Déclencheurs d'ajout seul
-- Le registre et le journal d'audit ne peuvent être ni modifiés ni supprimés.
-- =============================================================================
DELIMITER $$
CREATE TRIGGER `trgEcrituresRegistreBloquerUpdate` BEFORE UPDATE ON `ecrituresRegistre`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Les écritures du registre ne peuvent pas être modifiées.';
END$$
CREATE TRIGGER `trgEcrituresRegistreBloquerDelete` BEFORE DELETE ON `ecrituresRegistre`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Les écritures du registre ne peuvent pas être supprimées.';
END$$
CREATE TRIGGER `trgTransactionsRegistreBloquerUpdate` BEFORE UPDATE ON `transactionsRegistre`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Les transactions du registre ne peuvent pas être modifiées.';
END$$
CREATE TRIGGER `trgTransactionsRegistreBloquerDelete` BEFORE DELETE ON `transactionsRegistre`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Les transactions du registre ne peuvent pas être supprimées.';
END$$
CREATE TRIGGER `trgEvenementsAuditBloquerUpdate` BEFORE UPDATE ON `evenementsAudit`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le journal d''audit ne peut pas être modifié.';
END$$
CREATE TRIGGER `trgEvenementsAuditBloquerDelete` BEFORE DELETE ON `evenementsAudit`
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Le journal d''audit ne peut pas être supprimé.';
END$$
DELIMITER ;

-- =============================================================================
-- Vues
-- =============================================================================

-- Soldes recalculés depuis les écritures, pour contrôler soldesComptes.
CREATE OR REPLACE VIEW `vueSoldesRecalcules` AS
SELECT e.idCompteRegistre,
       SUM(CASE WHEN e.sens = 'credit' THEN e.montant ELSE -e.montant END) AS soldeRecalcule,
       MAX(e.dateCreation) AS dateDerniereEcriture
FROM ecrituresRegistre e
GROUP BY e.idCompteRegistre;

-- File de validation du back-office : opérations qui attendent l'équipe.
CREATE OR REPLACE VIEW `vueFileValidation` AS
SELECT o.idOperation, o.reference, o.type, o.statut, o.idUtilisateur, o.montantCrypto, o.montantFiat,
       o.codeDevise, o.idMembreAssigne, o.dateCreation,
       TIMESTAMPDIFF(MINUTE, o.dateCreation, UTC_TIMESTAMP(3)) AS minutesAttente
FROM operations o
WHERE o.statut IN ('paiementDeclare', 'enVerification', 'enTraitement');


-- =============================================================================
-- Données de référence
-- Les valeurs marquées comme estimations sont des valeurs par défaut, à régler
-- depuis le back-office. Aucune donnée personnelle, aucun numéro marchand réel.
-- =============================================================================

INSERT INTO `devises` (`idDevise`, `code`, `nom`, `symbole`, `decimales`) VALUES
(1, 'USD', 'Dollar américain', '$', 2),
(2, 'CDF', 'Franc congolais', 'FC', 0),
(3, 'XAF', 'Franc CFA (CEMAC)', 'FCFA', 0),
(4, 'XOF', 'Franc CFA (UEMOA)', 'FCFA', 0),
(5, 'GNF', 'Franc guinéen', 'FG', 0),
(6, 'NGN', 'Naira', '₦', 2),
(7, 'AOA', 'Kwanza', 'Kz', 2),
(8, 'DZD', 'Dinar algérien', 'DA', 2),
(9, 'MAD', 'Dirham marocain', 'DH', 2),
(10, 'TND', 'Dinar tunisien', 'DT', 3);
INSERT INTO `pays` (`idPays`, `codeIso2`, `nom`, `indicatifTelephonique`, `idDeviseLocale`, `region`, `ordreAffichage`) VALUES
(1, 'cd', 'Congo (RDC)', '+243', 2, 'afriqueCentrale', 1),
(2, 'cg', 'Congo', '+242', 3, 'afriqueCentrale', 2),
(3, 'cm', 'Cameroun', '+237', 3, 'afriqueCentrale', 3),
(4, 'ci', 'Côte d''Ivoire', '+225', 4, 'afriqueOuest', 4),
(5, 'sn', 'Sénégal', '+221', 4, 'afriqueOuest', 5),
(6, 'dz', 'Algérie', '+213', 8, 'afriqueNord', 6),
(7, 'ao', 'Angola', '+244', 7, 'afriqueAustrale', 7),
(8, 'bj', 'Bénin', '+229', 4, 'afriqueOuest', 8),
(9, 'bf', 'Burkina Faso', '+226', 4, 'afriqueOuest', 9),
(10, 'ga', 'Gabon', '+241', 3, 'afriqueCentrale', 10),
(11, 'gn', 'Guinée', '+224', 5, 'afriqueOuest', 11),
(12, 'ml', 'Mali', '+223', 4, 'afriqueOuest', 12),
(13, 'ma', 'Maroc', '+212', 9, 'afriqueNord', 13),
(14, 'ne', 'Niger', '+227', 4, 'afriqueOuest', 14),
(15, 'ng', 'Nigeria', '+234', 6, 'afriqueOuest', 15),
(16, 'tg', 'Togo', '+228', 4, 'afriqueOuest', 16),
(17, 'tn', 'Tunisie', '+216', 10, 'afriqueNord', 17);
-- Taux par défaut (estimations, à confirmer par Finance).
INSERT INTO `tauxChange` (`idDevise`, `unitesParUsd`, `source`, `dateEffet`) VALUES
(1, '1.000000', 'manuel', '2026-12-01 00:00:00'),
(2, '2400.000000', 'manuel', '2026-12-01 00:00:00'),
(3, '600.000000', 'manuel', '2026-12-01 00:00:00'),
(4, '600.000000', 'manuel', '2026-12-01 00:00:00');
INSERT INTO `operateursMobileMoney` (`idOperateur`, `code`, `nom`, `couleurMarque`) VALUES
(1, 'airtel', 'Airtel Money', '#E40000'),
(2, 'mpesa', 'M-Pesa', '#00A651'),
(3, 'orange', 'Orange Money', '#FF7900'),
(4, 'mtn', 'MTN MoMo', '#FFCB05'),
(5, 'wave', 'Wave', '#1DC8F2'),
(6, 'moov', 'Moov Money', '#0066B3'),
(7, 'afrimoney', 'Afrimoney', '#E30613'),
(8, 'free', 'Free Money', '#CD1E25');
-- Opérateurs ouverts en RDC. Les autres pays et les comptes marchands se configurent dans le back-office.
INSERT INTO `operateursPays` (`idPays`, `idOperateur`, `montantMinimum`, `montantMaximum`, `ordreAffichage`) VALUES
(1, 1, '1.00', '1000.00', 1),
(1, 2, '1.00', '1000.00', 2),
(1, 3, '1.00', '500.00', 3);
INSERT INTO `cryptomonnaies` (`idCrypto`, `symbole`, `nom`, `decimales`, `achatActif`, `venteActive`, `depotActif`, `retraitActif`, `ordreAffichage`) VALUES
(1, 'USDT', 'Tether', 6, 1, 1, 1, 1, 1),
(2, 'BTC', 'Bitcoin', 8, 1, 1, 0, 0, 2),
(3, 'ETH', 'Ethereum', 8, 1, 1, 0, 0, 3),
(4, 'BNB', 'BNB', 8, 1, 1, 0, 0, 4),
(5, 'SOL', 'Solana', 8, 1, 0, 0, 0, 5),
(6, 'TRX', 'Tron', 6, 1, 1, 0, 0, 6);
INSERT INTO `reseaux` (`idReseau`, `code`, `nom`, `urlExplorateur`) VALUES
(1, 'TRC20', 'Tron (TRC20)', 'https://tronscan.org/#/transaction/{txid}'),
(2, 'BEP20', 'BNB Smart Chain (BEP20)', 'https://bscscan.com/tx/{txid}');
-- USDT : TRC20 actif, BEP20 prévu (bientôt). Valeurs BEP20 estimées.
INSERT INTO `cryptoReseaux` (`idCryptoReseau`, `idCrypto`, `idReseau`, `confirmationsRequises`, `depotMinimum`, `fraisRetraitReseau`, `estActif`) VALUES
(1, 1, 1, 19, '10', '1', 1),
(2, 1, 2, 15, '10', '0.5', 0);
-- Plafonds par niveau : estimations à régler dans Règles et limites.
INSERT INTO `niveauxVerification` (`niveau`, `libelle`, `conditions`, `plafondAchatJourUsd`, `plafondRetraitJourUsdt`) VALUES
(0, 'Niveau 0', 'Email vérifié', '100.00', '0'),
(1, 'Niveau 1', 'Identité vérifiée', '2000.00', '1000'),
(2, 'Niveau 2', 'Identité et justificatif de domicile', '10000.00', '5000');
INSERT INTO `roles` (`idRole`, `code`, `nom`, `description`) VALUES
(1, 'superAdministrateur', 'Super administrateur', 'Tout, y compris équipe, rôles et retraits au-dessus du seuil.'),
(2, 'agentValidation', 'Agent de validation', 'Ordres d''achat et de vente, première validation des retraits.'),
(3, 'supportConformite', 'Support et conformité', 'Clients, KYC, tickets, litiges, suspensions.'),
(4, 'finance', 'Finance', 'Taux, frais, limites, réserves, rapprochement, seconde validation des retraits.'),
(5, 'auditeur', 'Auditeur', 'Lecture seule sur tout, aucune action.'),
(6, 'marketingContenu', 'Marketing et contenu', 'Parrainage, annonces, contenus, modèles de messages.'),
(7, 'technique', 'Technique', 'Supervision et paramètres techniques, aucun accès aux fonds.');
INSERT INTO `permissions` (`idPermission`, `code`, `module`, `libelle`) VALUES
(1, 'tableauDeBord.voir', 'tableauDeBord', 'Voir le tableau de bord'),
(2, 'ordres.voir', 'ordres', 'Voir les ordres'),
(3, 'ordres.valider', 'ordres', 'Valider ou rejeter un ordre d''achat ou de vente'),
(4, 'depots.voir', 'depots', 'Voir les dépôts'),
(5, 'depots.traiter', 'depots', 'Traiter un dépôt sous le minimum'),
(6, 'retraits.voir', 'retraits', 'Voir les retraits'),
(7, 'retraits.validerNiveau1', 'retraits', 'Première validation d''un retrait'),
(8, 'retraits.validerNiveau2', 'retraits', 'Seconde validation d''un retrait'),
(9, 'retraits.validerSeuil', 'retraits', 'Valider un retrait au-dessus du seuil'),
(10, 'envois.voir', 'envois', 'Voir les envois entre clients'),
(11, 'envois.controler', 'envois', 'Débloquer ou refuser un envoi bloqué'),
(12, 'litiges.voir', 'litiges', 'Voir les litiges'),
(13, 'litiges.traiter', 'litiges', 'Analyser un litige et proposer un remboursement'),
(14, 'remboursements.valider', 'litiges', 'Valider et exécuter un remboursement'),
(15, 'clients.voir', 'clients', 'Voir les clients et leur fiche'),
(16, 'clients.suspendre', 'clients', 'Suspendre ou réactiver un compte'),
(17, 'clients.ajusterSolde', 'clients', 'Demander un ajustement de solde'),
(18, 'clients.approuverAjustement', 'clients', 'Approuver un ajustement de solde'),
(19, 'kyc.voir', 'kyc', 'Voir les vérifications d''identité'),
(20, 'kyc.decider', 'kyc', 'Valider ou refuser une identité'),
(21, 'support.voir', 'support', 'Voir les tickets'),
(22, 'support.repondre', 'support', 'Répondre aux tickets'),
(23, 'finance.reserves', 'finance', 'Voir les réserves et les moyens de paiement'),
(24, 'finance.moyensPaiement', 'finance', 'Modifier numéros marchands et adresses de réserve'),
(25, 'finance.rapprochement', 'finance', 'Importer et clôturer les rapprochements'),
(26, 'rapports.voir', 'rapports', 'Voir les rapports'),
(27, 'rapports.exporter', 'rapports', 'Exporter les rapports'),
(28, 'configuration.voir', 'configuration', 'Voir la configuration'),
(29, 'configuration.fraisLimites', 'configuration', 'Modifier taux, frais et limites'),
(30, 'configuration.paysReseaux', 'configuration', 'Modifier pays, opérateurs, cryptos et réseaux'),
(31, 'configuration.generaux', 'configuration', 'Modifier les paramètres généraux et la maintenance'),
(32, 'configuration.approuver', 'configuration', 'Approuver une modification sensible'),
(33, 'croissance.parrainage', 'croissance', 'Gérer le parrainage'),
(34, 'croissance.annonces', 'croissance', 'Gérer les annonces'),
(35, 'croissance.contenus', 'croissance', 'Gérer les contenus du site'),
(36, 'croissance.modeles', 'croissance', 'Gérer les modèles de messages'),
(37, 'supervision.voir', 'supervision', 'Voir la supervision'),
(38, 'supervision.gerer', 'supervision', 'Gérer alertes, incidents, tâches et blocages'),
(39, 'equipe.voir', 'equipe', 'Voir l''équipe et les rôles'),
(40, 'equipe.gerer', 'equipe', 'Inviter, modifier ou désactiver un membre'),
(41, 'audit.voir', 'audit', 'Voir le journal d''audit');
INSERT INTO `rolesPermissions` (`idRole`, `idPermission`, `niveau`) VALUES
(1, 1, 'complet'),
(1, 2, 'complet'),
(1, 3, 'complet'),
(1, 4, 'complet'),
(1, 5, 'complet'),
(1, 6, 'complet'),
(1, 7, 'complet'),
(1, 8, 'complet'),
(1, 9, 'complet'),
(1, 10, 'complet'),
(1, 11, 'complet'),
(1, 12, 'complet'),
(1, 13, 'complet'),
(1, 14, 'complet'),
(1, 15, 'complet'),
(1, 16, 'complet'),
(1, 17, 'complet'),
(1, 18, 'complet'),
(1, 19, 'complet'),
(1, 20, 'complet'),
(1, 21, 'complet'),
(1, 22, 'complet'),
(1, 23, 'complet'),
(1, 24, 'complet'),
(1, 25, 'complet'),
(1, 26, 'complet'),
(1, 27, 'complet'),
(1, 28, 'complet'),
(1, 29, 'complet'),
(1, 30, 'complet'),
(1, 31, 'complet'),
(1, 32, 'complet'),
(1, 33, 'complet'),
(1, 34, 'complet'),
(1, 35, 'complet'),
(1, 36, 'complet'),
(1, 37, 'complet'),
(1, 38, 'complet'),
(1, 39, 'complet'),
(1, 40, 'complet'),
(1, 41, 'complet'),
(2, 1, 'complet'),
(2, 2, 'complet'),
(2, 3, 'complet'),
(2, 4, 'complet'),
(2, 6, 'complet'),
(2, 7, 'complet'),
(2, 10, 'complet'),
(2, 15, 'lecture'),
(2, 19, 'lecture'),
(3, 1, 'complet'),
(3, 2, 'lecture'),
(3, 4, 'lecture'),
(3, 5, 'complet'),
(3, 10, 'lecture'),
(3, 11, 'complet'),
(3, 12, 'complet'),
(3, 13, 'complet'),
(3, 15, 'complet'),
(3, 16, 'complet'),
(3, 17, 'complet'),
(3, 19, 'complet'),
(3, 20, 'complet'),
(3, 21, 'complet'),
(3, 22, 'complet'),
(4, 1, 'complet'),
(4, 2, 'lecture'),
(4, 4, 'lecture'),
(4, 6, 'complet'),
(4, 8, 'complet'),
(4, 12, 'lecture'),
(4, 14, 'complet'),
(4, 15, 'lecture'),
(4, 18, 'complet'),
(4, 23, 'complet'),
(4, 24, 'lecture'),
(4, 25, 'complet'),
(4, 26, 'complet'),
(4, 27, 'complet'),
(4, 28, 'complet'),
(4, 29, 'complet'),
(4, 30, 'lecture'),
(4, 32, 'complet'),
(5, 1, 'lecture'),
(5, 2, 'lecture'),
(5, 4, 'lecture'),
(5, 6, 'lecture'),
(5, 10, 'lecture'),
(5, 12, 'lecture'),
(5, 15, 'lecture'),
(5, 19, 'lecture'),
(5, 21, 'lecture'),
(5, 23, 'lecture'),
(5, 26, 'lecture'),
(5, 28, 'lecture'),
(5, 37, 'lecture'),
(5, 39, 'lecture'),
(5, 41, 'lecture'),
(6, 1, 'complet'),
(6, 28, 'lecture'),
(6, 33, 'complet'),
(6, 34, 'complet'),
(6, 35, 'complet'),
(6, 36, 'complet'),
(7, 1, 'complet'),
(7, 28, 'lecture'),
(7, 30, 'lecture'),
(7, 31, 'complet'),
(7, 37, 'complet'),
(7, 38, 'complet'),
(7, 41, 'lecture');
INSERT INTO `parametres` (`cle`, `valeur`, `typeValeur`, `unite`, `groupe`, `libelle`, `estSensible`, `estPublic`) VALUES
('frais.achat.pourcentage', '"5"', 'pourcentage', '%', 'frais', 'Frais d''achat', 1, 1),
('frais.vente.pourcentage', '"3"', 'pourcentage', '%', 'frais', 'Frais de vente', 1, 1),
('frais.conversion.pourcentage', '"1"', 'pourcentage', '%', 'frais', 'Frais de conversion (estimation)', 1, 1),
('frais.envoi.pourcentage', '"2"', 'pourcentage', '%', 'frais', 'Frais d''envoi entre clients (estimation)', 1, 1),
('frais.retrait.pourcentage', '"1"', 'pourcentage', '%', 'frais', 'Frais de retrait', 1, 1),
('frais.retrait.minimum', '"1"', 'montant', 'USDT', 'frais', 'Frais de retrait minimum', 1, 1),
('limites.achat.minimum', '"10"', 'montant', 'USD', 'limites', 'Achat minimum', 1, 1),
('limites.achat.maximum', '"1000"', 'montant', 'USD', 'limites', 'Achat maximum par opération', 1, 1),
('limites.vente.minimum', '"5"', 'montant', 'USDT', 'limites', 'Vente minimum', 1, 1),
('limites.retrait.minimum', '"2"', 'montant', 'USDT', 'limites', 'Retrait minimum', 1, 1),
('retraits.identiteObligatoire', 'true', 'booleen', NULL, 'securite', 'Identité obligatoire avant un retrait', 1, 1),
('retraits.codeConfirmation', 'true', 'booleen', NULL, 'securite', 'Code de confirmation pour les retraits', 1, 1),
('retraits.seuilSuperAdmin', '"1000"', 'montant', 'USDT', 'securite', 'Seuil de validation Super administrateur', 1, 0),
('envois.seuilControle', '"300"', 'montant', 'USDT', 'securite', 'Seuil de contrôle des envois', 1, 0),
('ordres.delaiPaiementMinutes', '15', 'duree', 'min', 'delais', 'Délai pour payer un achat', 1, 1),
('cours.dureeValiditeMinutes', '15', 'duree', 'min', 'delais', 'Validité du cours après confirmation', 1, 1),
('ordres.delaiCibleMinutes', '30', 'duree', 'min', 'delais', 'Délai cible de traitement', 0, 0),
('retraits.delaiAnnonce', '"24 à 48 h"', 'texte', NULL, 'delais', 'Délai de retrait annoncé', 0, 1),
('parrainage.actif', 'true', 'booleen', NULL, 'parrainage', 'Programme de parrainage actif', 1, 1),
('parrainage.gainParInscription', '"0.05"', 'montant', 'USD', 'parrainage', 'Gain par inscription', 1, 1),
('parrainage.minimumRetrait', '"0.10"', 'montant', 'USD', 'parrainage', 'Seuil de retrait des gains', 1, 1),
('sessions.inactiviteClientMinutes', '15', 'duree', 'min', 'sessions', 'Déconnexion des clients après inactivité', 0, 1),
('sessions.inactiviteEquipeMinutes', '30', 'duree', 'min', 'sessions', 'Déconnexion de l''équipe après inactivité', 0, 0),
('connexion.essaisMaximum', '3', 'nombre', NULL, 'sessions', 'Essais avant blocage', 0, 0),
('connexion.dureeBlocageMinutes', '15', 'duree', 'min', 'sessions', 'Durée du blocage', 0, 0),
('equipe.doubleAuthentificationObligatoire', 'true', 'booleen', NULL, 'sessions', 'Validation en deux étapes obligatoire pour l''équipe', 1, 0),
('assistance.whatsapp', '""', 'texte', NULL, 'assistance', 'Numéro WhatsApp de l''assistance (à renseigner)', 0, 1),
('assistance.horaires', '"8 h à 20 h"', 'texte', NULL, 'assistance', 'Horaires de l''assistance', 0, 1),
('assistance.email', '"support@congo-exchange.com"', 'texte', NULL, 'assistance', 'Email de l''assistance', 0, 1),
('maintenance.active', 'false', 'booleen', NULL, 'maintenance', 'Mode maintenance', 0, 1),
('maintenance.message', '""', 'texte', NULL, 'maintenance', 'Message de maintenance', 0, 1),
('maintenance.debut', 'null', 'texte', NULL, 'maintenance', 'Début de la maintenance prévue', 0, 1),
('maintenance.fin', 'null', 'texte', NULL, 'maintenance', 'Fin de la maintenance prévue', 0, 1),
('mobile.versionMinimale', '"1.0.0"', 'texte', NULL, 'versions', 'Version minimale de l''application', 0, 1),
('mobile.miseAJourForcee', 'false', 'booleen', NULL, 'versions', 'Mise à jour forcée', 0, 1),
('mobile.messageMiseAJour', '"Une nouvelle version est disponible."', 'texte', NULL, 'versions', 'Message de mise à jour', 0, 1),
('affichage.langueDefaut', '"fr"', 'texte', NULL, 'affichage', 'Langue par défaut', 0, 1),
('affichage.deviseDefaut', '"USD"', 'texte', NULL, 'affichage', 'Devise d''affichage par défaut', 0, 1),
('affichage.themeDefaut', '"systeme"', 'texte', NULL, 'affichage', 'Thème par défaut', 0, 1),
('fichiers.tailleMaxKycMo', '5', 'nombre', 'Mo', 'kyc', 'Taille maximale d''une photo d''identité', 0, 1),
('exports.dureeValiditeJours', '7', 'duree', 'j', 'donnees', 'Validité du lien d''export', 0, 1),
('invitations.dureeValiditeHeures', '48', 'duree', 'h', 'equipe', 'Validité d''une invitation', 0, 0);
INSERT INTO `tachesPlanifiees` (`code`, `description`, `frequence`) VALUES
('cours.actualiser', 'Actualise les cours des cryptos', 'toutes les 15 s'),
('ordres.expirer', 'Annule les achats non payés après le délai', '* * * * *'),
('tron.scannerDepots', 'Détecte les dépôts et met à jour les confirmations', 'toutes les 10 s'),
('parrainage.crediter', 'Crédite les gains de parrainage validés', '0 2 * * *'),
('rapports.quotidiens', 'Calcule les statistiques journalières', '0 6 * * *'),
('kyc.relancer', 'Relance les vérifications d''identité incomplètes', '0 9 * * *'),
('registre.verifierSoldes', 'Compare soldesComptes et vueSoldesRecalcules', '30 3 * * *'),
('donnees.effacer', 'Efface les données arrivées au terme de leur conservation', '0 4 * * *');
INSERT INTO `reglesAlerte` (`nom`, `metrique`, `operateur`, `seuil`, `dureeMinutes`, `canaux`, `gravite`, `estActive`) VALUES
('Taux d''erreur API', 'api.tauxErreurPourcent', 'superieur', '1', 5, 'email,whatsapp', 'haute', 1),
('Latence p95 API', 'api.latenceP95Ms', 'superieur', '800', 10, 'email', 'moyenne', 1),
('Ordres en retard', 'ordres.enRetard', 'superieur', '5', 1, 'backoffice,whatsapp', 'haute', 1),
('Réserve Mobile Money basse', 'reserves.mobileMoneyUsd', 'inferieur', '3000', 1, 'email', 'moyenne', 1),
('Échecs SMS', 'sms.tauxEchecPourcent', 'superieur', '10', 5, 'email,whatsapp', 'haute', 1),
('Nœud Tron en retard', 'tron.retardBlocs', 'superieur', '20', 5, 'email', 'moyenne', 1),
('Connexions échouées', 'auth.echecsParMinute', 'superieur', '50', 1, 'email', 'moyenne', 0);
INSERT INTO `pagesContenu` (`slug`, `type`, `nomInterne`) VALUES
('accueil', 'page', 'Page d''accueil'),
('faq', 'faq', 'Questions fréquentes'),
('devenir-partenaire', 'page', 'Devenir partenaire'),
('a-propos', 'page', 'À propos'),
('conditions-generales', 'legal', 'Conditions générales'),
('politique-de-confidentialite', 'legal', 'Politique de confidentialité'),
('avertissement-risques', 'legal', 'Avertissement sur les risques');
INSERT INTO `modelesMessages` (`code`, `canal`, `objet`, `contenu`) VALUES
('codeVerification', 'email', 'Votre code de vérification', 'Bonjour {{prenom}}, votre code est {{code}}. Il expire dans {{minutes}} minutes. Ne le communiquez à personne.'),
('achatTermine', 'email', 'Votre achat de {{montant}} {{crypto}} est terminé', 'Bonjour {{prenom}}, vos {{montant}} {{crypto}} ont été envoyés sur votre portefeuille. Référence : {{reference}}.'),
('paiementEnVerification', 'push', 'Paiement en vérification', 'Commande {{reference}} : nous confirmons votre paiement.'),
('codeRetrait', 'sms', NULL, 'Congo Exchange : code de retrait {{code}}. Ne le partagez avec personne.'),
('identiteRefusee', 'email', 'Vérification d''identité refusée', 'Bonjour {{prenom}}, votre vérification a été refusée : {{motif}}. Vous pouvez renvoyer vos documents.');

INSERT INTO `verrous` (`code`) VALUES
('audit');

INSERT INTO `parametres` (`cle`, `valeur`, `typeValeur`, `unite`, `groupe`, `libelle`, `estSensible`, `estPublic`) VALUES
('sessions.dureeMaximaleJours', '30', 'duree', 'j', 'sessions', 'Durée maximale d''une session', 0, 0),
('codes.dureeValiditeMinutes', '10', 'duree', 'min', 'sessions', 'Validité d''un code reçu par email', 0, 1),
('codes.delaiRenvoiSecondes', '60', 'duree', 's', 'sessions', 'Attente avant de renvoyer un code', 0, 1),
('codes.essaisMaximum', '5', 'nombre', NULL, 'sessions', 'Essais par code reçu', 0, 0),
('codes.envoisMaximumParHeure', '5', 'nombre', NULL, 'sessions', 'Codes envoyés par heure et par compte', 0, 0),
('motDePasse.longueurMinimaleClient', '8', 'nombre', NULL, 'sessions', 'Longueur minimale du mot de passe d''un client', 0, 1),
('motDePasse.longueurMinimaleEquipe', '12', 'nombre', NULL, 'sessions', 'Longueur minimale du mot de passe d''un membre', 0, 1),
('motDePasse.lienValiditeMinutes', '30', 'duree', 'min', 'sessions', 'Validité du lien de réinitialisation', 0, 1);

INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`) VALUES
('codeVerification', 'email', 'en', 'Your verification code', 'Hello {{prenom}}, your code is {{code}}. It expires in {{minutes}} minutes. Do not share it with anyone.'),
('reinitialisationMotDePasse', 'email', 'fr', 'Choisir un nouveau mot de passe', 'Bonjour {{prenom}}, ouvrez ce lien pour choisir un nouveau mot de passe : {{lien}}\n\nIl est valable {{minutes}} minutes et ne fonctionne qu''une fois. Si vous n''avez rien demandé, ignorez ce message.'),
('reinitialisationMotDePasse', 'email', 'en', 'Choose a new password', 'Hello {{prenom}}, open this link to choose a new password: {{lien}}\n\nIt is valid for {{minutes}} minutes and works only once. If you did not request it, ignore this message.'),
('motDePasseModifie', 'email', 'fr', 'Votre mot de passe a été modifié', 'Bonjour {{prenom}}, le mot de passe de votre compte vient d''être modifié et vos autres appareils ont été déconnectés. Si ce n''est pas vous, réinitialisez votre mot de passe et contactez l''assistance.'),
('motDePasseModifie', 'email', 'en', 'Your password has been changed', 'Hello {{prenom}}, the password of your account has just been changed and your other devices have been signed out. If this was not you, reset your password and contact support.'),
('invitationEquipe', 'email', 'fr', 'Invitation à rejoindre l''équipe', 'Bonjour {{prenom}}, {{invitant}} vous invite à rejoindre le back-office en tant que {{role}}. Ouvrez ce lien pour choisir votre mot de passe : {{lien}}\n\nIl est valable {{heures}} heures.'),
('invitationEquipe', 'email', 'en', 'Invitation to join the team', 'Hello {{prenom}}, {{invitant}} invites you to join the back office as {{role}}. Open this link to choose your password: {{lien}}\n\nIt is valid for {{heures}} hours.');

INSERT INTO `verrous` (`code`) VALUES
('configuration');

-- Aide affichée sous les réglages, reprise des maquettes.
UPDATE `parametres` SET `description` = 'Montant le plus bas accepté pour un achat.' WHERE `cle` = 'limites.achat.minimum';
UPDATE `parametres` SET `description` = 'Au-delà, l''ordre est refusé.' WHERE `cle` = 'limites.achat.maximum';
UPDATE `parametres` SET `description` = 'Le client doit avoir un niveau 1 au minimum.' WHERE `cle` = 'retraits.identiteObligatoire';
UPDATE `parametres` SET `description` = 'Envoyé par email à chaque retrait.' WHERE `cle` = 'retraits.codeConfirmation';
UPDATE `parametres` SET `description` = 'Retraits au-delà de ce montant.' WHERE `cle` = 'retraits.seuilSuperAdmin';
UPDATE `parametres` SET `description` = 'Les transferts au-delà sont bloqués pour contrôle.' WHERE `cle` = 'envois.seuilControle';
UPDATE `parametres` SET `description` = 'Après ce délai, l''ordre expire.' WHERE `cle` = 'ordres.delaiPaiementMinutes';
UPDATE `parametres` SET `description` = 'Au-delà, l''ordre passe en retard.' WHERE `cle` = 'ordres.delaiCibleMinutes';
UPDATE `parametres` SET `description` = 'Bloque achats, ventes, dépôts et retraits. La consultation reste possible.' WHERE `cle` = 'maintenance.active';
UPDATE `parametres` SET `description` = 'Visible sur le site et l''application.' WHERE `cle` = 'maintenance.message';
UPDATE `parametres` SET `description` = 'Le client peut la changer.' WHERE `cle` = 'affichage.deviseDefaut';
UPDATE `parametres` SET `description` = 'En dessous, l''application demande une mise à jour.' WHERE `cle` = 'mobile.versionMinimale';
UPDATE `parametres` SET `description` = 'Bloque l''usage tant que la mise à jour n''est pas faite.' WHERE `cle` = 'mobile.miseAJourForcee';

-- Variables qu'un modèle de message peut utiliser.
UPDATE `modelesMessages` SET `variables` = '["prenom", "code", "minutes"]' WHERE `code` = 'codeVerification';
UPDATE `modelesMessages` SET `variables` = '["prenom", "montant", "crypto", "reference"]' WHERE `code` = 'achatTermine';
UPDATE `modelesMessages` SET `variables` = '["reference"]' WHERE `code` = 'paiementEnVerification';
UPDATE `modelesMessages` SET `variables` = '["code"]' WHERE `code` = 'codeRetrait';
UPDATE `modelesMessages` SET `variables` = '["prenom", "motif"]' WHERE `code` = 'identiteRefusee';
UPDATE `modelesMessages` SET `variables` = '["prenom", "lien", "minutes"]' WHERE `code` = 'reinitialisationMotDePasse';
UPDATE `modelesMessages` SET `variables` = '["prenom"]' WHERE `code` = 'motDePasseModifie';
UPDATE `modelesMessages` SET `variables` = '["prenom", "invitant", "role", "lien", "heures"]' WHERE `code` = 'invitationEquipe';

-- Cours des cryptos et tâches qui les tiennent à jour.
UPDATE `cryptomonnaies` SET `identifiantCours` = 'tether' WHERE `symbole` = 'USDT';
UPDATE `cryptomonnaies` SET `identifiantCours` = 'bitcoin' WHERE `symbole` = 'BTC';
UPDATE `cryptomonnaies` SET `identifiantCours` = 'ethereum' WHERE `symbole` = 'ETH';
UPDATE `cryptomonnaies` SET `identifiantCours` = 'binancecoin' WHERE `symbole` = 'BNB';
UPDATE `cryptomonnaies` SET `identifiantCours` = 'solana' WHERE `symbole` = 'SOL';
UPDATE `cryptomonnaies` SET `identifiantCours` = 'tron' WHERE `symbole` = 'TRX';

-- Le cron de l'hébergement ne descend pas sous la minute.
UPDATE `tachesPlanifiees` SET `frequence` = '* * * * *' WHERE `code` = 'cours.actualiser';
INSERT INTO `tachesPlanifiees` (`code`, `description`, `frequence`) VALUES
('cours.alleger', 'Réduit l''historique des cours : un par heure, puis un par jour', '15 3 * * *');

-- Met en série l'ouverture des comptes du registre.
INSERT INTO `verrous` (`code`) VALUES
('registre');

-- Vérification d'identité.
INSERT INTO `parametres` (`cle`, `valeur`, `typeValeur`, `unite`, `groupe`, `libelle`, `estSensible`, `estPublic`) VALUES
('kyc.delaiCibleHeures', '24', 'duree', 'h', 'kyc', 'Délai de vérification annoncé aux clients', 0, 1);

INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`, `variables`) VALUES
('identiteRefusee', 'email', 'en', 'Identity check declined', 'Hello {{prenom}}, your identity check was declined: {{motif}}. You can send your documents again.', '["prenom", "motif"]'),
('identiteValidee', 'email', 'fr', 'Votre identité est vérifiée', 'Bonjour {{prenom}}, votre identité est vérifiée. Vos nouveaux plafonds s''appliquent dès maintenant.', '["prenom"]'),
('identiteValidee', 'email', 'en', 'Your identity is verified', 'Hello {{prenom}}, your identity is verified. Your new limits apply from now on.', '["prenom"]'),
('identiteDocumentDemande', 'email', 'fr', 'Un nouveau document est nécessaire', 'Bonjour {{prenom}}, nous avons besoin d''un nouveau document pour vérifier votre identité : {{motif}}. Renvoyez vos photos depuis votre profil.', '["prenom", "motif"]'),
('identiteDocumentDemande', 'email', 'en', 'A new document is needed', 'Hello {{prenom}}, we need a new document to check your identity: {{motif}}. Send your photos again from your profile.', '["prenom", "motif"]');

-- Opérations.
INSERT INTO `parametres` (`cle`, `valeur`, `typeValeur`, `unite`, `groupe`, `libelle`, `description`, `estSensible`, `estPublic`) VALUES
('ordres.validiteAdresseMinutes', '30', 'duree', 'min', 'delais', 'Délai pour envoyer les cryptos d''une vente', 'Après ce délai, la vente est annulée.', 1, 1);

INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`, `variables`) VALUES
('achatTermine', 'email', 'en', 'Your purchase of {{montant}} {{crypto}} is complete', 'Hello {{prenom}}, your {{montant}} {{crypto}} have been sent to your wallet. Reference: {{reference}}.', '["prenom", "montant", "crypto", "reference"]'),
('venteTerminee', 'email', 'fr', 'Votre vente {{reference}} est payée', 'Bonjour {{prenom}}, nous avons payé {{montant}} {{crypto}} sur votre compte Mobile Money. Référence : {{reference}}.', '["prenom", "montant", "crypto", "reference"]'),
('venteTerminee', 'email', 'en', 'Your sale {{reference}} has been paid', 'Hello {{prenom}}, we have paid {{montant}} {{crypto}} to your Mobile Money account. Reference: {{reference}}.', '["prenom", "montant", "crypto", "reference"]'),
('envoiRecu', 'email', 'fr', 'Vous avez reçu {{montant}} {{crypto}}', 'Bonjour {{prenom}}, {{expediteur}} vous a envoyé {{montant}} {{crypto}}. Ils sont disponibles sur votre portefeuille. Référence : {{reference}}.', '["prenom", "expediteur", "montant", "crypto", "reference"]'),
('envoiRecu', 'email', 'en', 'You received {{montant}} {{crypto}}', 'Hello {{prenom}}, {{expediteur}} sent you {{montant}} {{crypto}}. They are available in your wallet. Reference: {{reference}}.', '["prenom", "expediteur", "montant", "crypto", "reference"]'),
('codeRetrait', 'email', 'fr', 'Votre code de retrait', 'Bonjour {{prenom}}, votre code est {{code}}. Il confirme le retrait de {{montant}} {{crypto}} vers l''adresse {{adresse}}.\n\nNe le communiquez à personne. Si vous n''avez rien demandé, changez votre mot de passe et contactez l''assistance.', '["prenom", "code", "montant", "crypto", "adresse", "reference"]'),
('codeRetrait', 'email', 'en', 'Your withdrawal code', 'Hello {{prenom}}, your code is {{code}}. It confirms the withdrawal of {{montant}} {{crypto}} to the address {{adresse}}.\n\nDo not share it with anyone. If you did not request it, change your password and contact support.', '["prenom", "code", "montant", "crypto", "adresse", "reference"]'),
('retraitEnvoye', 'email', 'fr', 'Votre retrait de {{montant}} {{crypto}} est envoyé', 'Bonjour {{prenom}}, {{montant}} {{crypto}} ont été envoyés vers l''adresse {{adresse}}. Transaction : {{txid}}. Référence : {{reference}}.', '["prenom", "montant", "crypto", "adresse", "txid", "reference"]'),
('retraitEnvoye', 'email', 'en', 'Your withdrawal of {{montant}} {{crypto}} has been sent', 'Hello {{prenom}}, {{montant}} {{crypto}} have been sent to the address {{adresse}}. Transaction: {{txid}}. Reference: {{reference}}.', '["prenom", "montant", "crypto", "adresse", "txid", "reference"]'),
('operationRejetee', 'email', 'fr', 'Votre opération {{reference}} a été refusée', 'Bonjour {{prenom}}, votre opération {{reference}} de {{montant}} {{crypto}} a été refusée : {{motif}}. Si vous pensez à une erreur, contactez l''assistance.', '["prenom", "montant", "crypto", "reference", "motif"]'),
('operationRejetee', 'email', 'en', 'Your transaction {{reference}} was declined', 'Hello {{prenom}}, your transaction {{reference}} of {{montant}} {{crypto}} was declined: {{motif}}. If you think this is a mistake, contact support.', '["prenom", "montant", "crypto", "reference", "motif"]'),
('precisionDemandee', 'email', 'fr', 'Une précision est nécessaire pour {{reference}}', 'Bonjour {{prenom}}, nous avons besoin d''une précision pour traiter votre opération {{reference}} de {{montant}} {{crypto}} : {{motif}}', '["prenom", "montant", "crypto", "reference", "motif"]'),
('precisionDemandee', 'email', 'en', 'We need more details about {{reference}}', 'Hello {{prenom}}, we need more details to process your transaction {{reference}} of {{montant}} {{crypto}}: {{motif}}', '["prenom", "montant", "crypto", "reference", "motif"]'),
('codeNumeroMobileMoney', 'email', 'fr', 'Confirmez votre numéro Mobile Money', 'Bonjour {{prenom}}, votre code est {{code}}. Il confirme l''ajout du numéro {{numero}} à votre compte.\n\nNe le communiquez à personne. Si vous n''avez rien demandé, changez votre mot de passe et contactez l''assistance.', '["prenom", "code", "numero"]'),
('codeNumeroMobileMoney', 'email', 'en', 'Confirm your Mobile Money number', 'Hello {{prenom}}, your code is {{code}}. It confirms that the number {{numero}} will be added to your account.\n\nDo not share it with anyone. If you did not request it, change your password and contact support.', '["prenom", "code", "numero"]');

-- Notifications : le même texte sert dans l'application et sur le téléphone.
UPDATE `modelesMessages` SET `canal` = 'application' WHERE `code` = 'paiementEnVerification' AND `canal` = 'push';

INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`, `variables`) VALUES
('paiementEnVerification', 'application', 'en', 'Payment being checked', 'Order {{reference}}: we are confirming your payment.', '["reference"]'),
('achatTermine', 'application', 'fr', 'Achat terminé', 'Vos {{montant}} {{crypto}} ont été envoyés. Référence : {{reference}}.', '["montant", "crypto", "reference"]'),
('achatTermine', 'application', 'en', 'Purchase complete', 'Your {{montant}} {{crypto}} have been sent. Reference: {{reference}}.', '["montant", "crypto", "reference"]'),
('venteTerminee', 'application', 'fr', 'Vente terminée', '{{montant}} {{crypto}} envoyés sur votre compte Mobile Money. Référence : {{reference}}.', '["montant", "crypto", "reference"]'),
('venteTerminee', 'application', 'en', 'Sale complete', '{{montant}} {{crypto}} sent to your Mobile Money account. Reference: {{reference}}.', '["montant", "crypto", "reference"]'),
('envoiRecu', 'application', 'fr', 'Vous avez reçu {{montant}} {{crypto}}', '{{expediteur}} vous les a envoyés. Référence : {{reference}}.', '["expediteur", "montant", "crypto", "reference"]'),
('envoiRecu', 'application', 'en', 'You received {{montant}} {{crypto}}', 'Sent by {{expediteur}}. Reference: {{reference}}.', '["expediteur", "montant", "crypto", "reference"]'),
('envoiTermine', 'application', 'fr', 'Envoi terminé', 'Vos {{montant}} {{crypto}} ont été remis au destinataire. Référence : {{reference}}.', '["montant", "crypto", "reference"]'),
('envoiTermine', 'application', 'en', 'Transfer complete', 'Your {{montant}} {{crypto}} have reached the recipient. Reference: {{reference}}.', '["montant", "crypto", "reference"]'),
('retraitEnvoye', 'application', 'fr', 'Retrait envoyé', '{{montant}} {{crypto}} ont été envoyés vers l''adresse {{adresse}}.', '["montant", "crypto", "reference", "adresse", "txid"]'),
('retraitEnvoye', 'application', 'en', 'Withdrawal sent', '{{montant}} {{crypto}} have been sent to the address {{adresse}}.', '["montant", "crypto", "reference", "adresse", "txid"]'),
('operationRejetee', 'application', 'fr', 'Opération refusée', 'Votre opération {{reference}} a été refusée : {{motif}}.', '["montant", "crypto", "reference", "motif"]'),
('operationRejetee', 'application', 'en', 'Transaction declined', 'Your transaction {{reference}} was declined: {{motif}}.', '["montant", "crypto", "reference", "motif"]'),
('operationExpiree', 'application', 'fr', 'Opération annulée', 'Le délai de votre opération {{reference}} de {{montant}} {{crypto}} est dépassé.', '["montant", "crypto", "reference"]'),
('operationExpiree', 'application', 'en', 'Transaction cancelled', 'Your transaction {{reference}} of {{montant}} {{crypto}} has timed out.', '["montant", "crypto", "reference"]'),
('precisionDemandee', 'application', 'fr', 'Une précision est nécessaire', 'Votre opération {{reference}} : {{motif}}', '["montant", "crypto", "reference", "motif"]'),
('precisionDemandee', 'application', 'en', 'We need more details', 'Your transaction {{reference}}: {{motif}}', '["montant", "crypto", "reference", "motif"]'),
('nouvelleConnexion', 'application', 'fr', 'Nouvelle connexion', '{{appareil}}. Si ce n''est pas vous, changez votre mot de passe.', '["appareil"]'),
('nouvelleConnexion', 'application', 'en', 'New sign-in', '{{appareil}}. If this was not you, change your password.', '["appareil"]'),
('nouvelleConnexion', 'email', 'fr', 'Nouvelle connexion à votre compte', 'Bonjour {{prenom}}, votre compte vient d''être ouvert sur un nouvel appareil : {{appareil}}. Si ce n''est pas vous, changez votre mot de passe et contactez l''assistance.', '["prenom", "appareil"]'),
('nouvelleConnexion', 'email', 'en', 'New sign-in to your account', 'Hello {{prenom}}, your account has just been opened on a new device: {{appareil}}. If this was not you, change your password and contact support.', '["prenom", "appareil"]'),
('motDePasseModifie', 'application', 'fr', 'Mot de passe modifié', 'Vos autres appareils ont été déconnectés.', '[]'),
('motDePasseModifie', 'application', 'en', 'Password changed', 'Your other devices have been signed out.', '[]'),
('identiteValidee', 'application', 'fr', 'Identité vérifiée', 'Vos nouveaux plafonds s''appliquent dès maintenant.', '[]'),
('identiteValidee', 'application', 'en', 'Identity verified', 'Your new limits apply from now on.', '[]'),
('identiteRefusee', 'application', 'fr', 'Vérification d''identité refusée', '{{motif}}. Vous pouvez renvoyer vos documents.', '["motif"]'),
('identiteRefusee', 'application', 'en', 'Identity check declined', '{{motif}}. You can send your documents again.', '["motif"]'),
('identiteDocumentDemande', 'application', 'fr', 'Un nouveau document est nécessaire', '{{motif}}. Renvoyez vos photos depuis votre profil.', '["motif"]'),
('identiteDocumentDemande', 'application', 'en', 'A new document is needed', '{{motif}}. Send your photos again from your profile.', '["motif"]');

INSERT INTO `tachesPlanifiees` (`code`, `description`, `frequence`) VALUES
('messages.relancer', 'Relance les emails et les notifications non envoyés', '* * * * *');

-- Assistance : annonces faites au client.
INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`, `variables`) VALUES
('reponseAssistance', 'application', 'fr', 'L''assistance vous a répondu', 'Demande {{ticket}} : {{sujet}}.', '["ticket", "sujet"]'),
('reponseAssistance', 'application', 'en', 'Support has replied', 'Request {{ticket}}: {{sujet}}.', '["ticket", "sujet"]'),
('reponseAssistance', 'email', 'fr', 'Réponse à votre demande {{ticket}}', 'Bonjour {{prenom}}, l''assistance a répondu à votre demande {{ticket}} ({{sujet}}). Connectez-vous à Congo Exchange, puis ouvrez Assistance pour lire la réponse.', '["prenom", "ticket", "sujet"]'),
('reponseAssistance', 'email', 'en', 'Reply to your request {{ticket}}', 'Hello {{prenom}}, support has replied to your request {{ticket}} ({{sujet}}). Sign in to Congo Exchange, then open Support to read the reply.', '["prenom", "ticket", "sujet"]'),
('demandeResolue', 'application', 'fr', 'Demande résolue', 'Votre demande {{ticket}} est résolue : {{sujet}}. Vous pouvez y répondre pour la rouvrir.', '["ticket", "sujet"]'),
('demandeResolue', 'application', 'en', 'Request resolved', 'Your request {{ticket}} is resolved: {{sujet}}. You can reply to reopen it.', '["ticket", "sujet"]');

-- Litiges, remboursements et ajustements : annonces faites au client.
INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`, `variables`) VALUES
('precisionLitige', 'application', 'fr', 'Une précision est nécessaire', 'Dossier {{litige}} : {{message}}', '["litige", "message"]'),
('precisionLitige', 'application', 'en', 'We need more details', 'Case {{litige}}: {{message}}', '["litige", "message"]'),
('precisionLitige', 'email', 'fr', 'Une précision est nécessaire pour le dossier {{litige}}', 'Bonjour {{prenom}}, nous avons besoin d''une précision pour traiter votre dossier {{litige}} : {{message}}\n\nRépondez depuis Assistance.', '["prenom", "litige", "message"]'),
('precisionLitige', 'email', 'en', 'We need more details about case {{litige}}', 'Hello {{prenom}}, we need more details about your case {{litige}}: {{message}}\n\nReply from Support.', '["prenom", "litige", "message"]'),
('litigeRefuse', 'application', 'fr', 'Dossier refusé', 'Dossier {{litige}} : {{message}}', '["litige", "message"]'),
('litigeRefuse', 'application', 'en', 'Case declined', 'Case {{litige}}: {{message}}', '["litige", "message"]'),
('litigeRefuse', 'email', 'fr', 'Votre dossier {{litige}} a été refusé', 'Bonjour {{prenom}}, votre dossier {{litige}} a été refusé : {{message}}', '["prenom", "litige", "message"]'),
('litigeRefuse', 'email', 'en', 'Your case {{litige}} was declined', 'Hello {{prenom}}, your case {{litige}} was declined: {{message}}', '["prenom", "litige", "message"]'),
('litigeClos', 'application', 'fr', 'Dossier clos', 'Dossier {{litige}} : {{message}}', '["litige", "message"]'),
('litigeClos', 'application', 'en', 'Case closed', 'Case {{litige}}: {{message}}', '["litige", "message"]'),
('litigeClos', 'email', 'fr', 'Votre dossier {{litige}} est clos', 'Bonjour {{prenom}}, votre dossier {{litige}} est clos : {{message}}', '["prenom", "litige", "message"]'),
('litigeClos', 'email', 'en', 'Your case {{litige}} is closed', 'Hello {{prenom}}, your case {{litige}} is closed: {{message}}', '["prenom", "litige", "message"]'),
('remboursementEffectue', 'application', 'fr', 'Remboursement de {{montant}} {{unite}} envoyé', 'Dossier {{litige}} : {{message}}', '["litige", "montant", "unite", "message"]'),
('remboursementEffectue', 'application', 'en', 'Refund of {{montant}} {{unite}} sent', 'Case {{litige}}: {{message}}', '["litige", "montant", "unite", "message"]'),
('remboursementEffectue', 'email', 'fr', 'Votre remboursement de {{montant}} {{unite}} est envoyé', 'Bonjour {{prenom}}, votre remboursement de {{montant}} {{unite}} a été envoyé (dossier {{litige}}). {{message}}', '["prenom", "litige", "montant", "unite", "message"]'),
('remboursementEffectue', 'email', 'en', 'Your refund of {{montant}} {{unite}} has been sent', 'Hello {{prenom}}, your refund of {{montant}} {{unite}} has been sent (case {{litige}}). {{message}}', '["prenom", "litige", "montant", "unite", "message"]'),
('soldeCredite', 'application', 'fr', 'Solde crédité', '{{montant}} {{crypto}} ont été ajoutés à votre solde par notre équipe.', '["montant", "crypto"]'),
('soldeCredite', 'application', 'en', 'Balance credited', 'Our team added {{montant}} {{crypto}} to your balance.', '["montant", "crypto"]'),
('soldeCredite', 'email', 'fr', 'Votre solde a été crédité', 'Bonjour {{prenom}}, notre équipe a ajouté {{montant}} {{crypto}} à votre solde.', '["prenom", "montant", "crypto"]'),
('soldeCredite', 'email', 'en', 'Your balance was credited', 'Hello {{prenom}}, our team added {{montant}} {{crypto}} to your balance.', '["prenom", "montant", "crypto"]'),
('soldeDebite', 'application', 'fr', 'Solde corrigé', '{{montant}} {{crypto}} ont été retirés de votre solde par notre équipe.', '["montant", "crypto"]'),
('soldeDebite', 'application', 'en', 'Balance corrected', 'Our team removed {{montant}} {{crypto}} from your balance.', '["montant", "crypto"]'),
('soldeDebite', 'email', 'fr', 'Votre solde a été corrigé', 'Bonjour {{prenom}}, notre équipe a retiré {{montant}} {{crypto}} de votre solde. Une question ? Écrivez à l''assistance.', '["prenom", "montant", "crypto"]'),
('soldeDebite', 'email', 'en', 'Your balance was corrected', 'Hello {{prenom}}, our team removed {{montant}} {{crypto}} from your balance. Any questions? Contact support.', '["prenom", "montant", "crypto"]');

SET FOREIGN_KEY_CHECKS = 1;

-- Fin du fichier. Le premier compte Super administrateur se crée avec la commande de l'API, jamais par insertion manuelle.

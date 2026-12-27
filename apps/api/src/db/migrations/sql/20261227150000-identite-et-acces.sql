ALTER TABLE `utilisateurs`
  ADD COLUMN `estNumeroWhatsapp` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Le téléphone est aussi le numéro WhatsApp.' AFTER `telephone`,
  ADD COLUMN `dateModificationMotDePasse` DATETIME(3) NULL COMMENT 'Dernier changement de mot de passe. Vide s''il n''a jamais changé.' AFTER `motDePasseHash`,
  ADD COLUMN `dernierPasTotp` BIGINT UNSIGNED NULL COMMENT 'Dernier intervalle de 30 s utilisé, pour refuser un code déjà employé.' AFTER `dateActivationTotp`,
  ADD COLUMN `exigeCodeNouvelAppareil` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Code par email à la connexion sur un nouvel appareil.' AFTER `dernierPasTotp`,
  ADD COLUMN `autoriseMultiAppareils` TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Sessions simultanées sur plusieurs appareils.' AFTER `exigeCodeNouvelAppareil`;

ALTER TABLE `membresEquipe`
  ADD COLUMN `dateModificationMotDePasse` DATETIME(3) NULL COMMENT 'Dernier changement de mot de passe. Vide s''il n''a jamais changé.' AFTER `motDePasseHash`,
  ADD COLUMN `dernierPasTotp` BIGINT UNSIGNED NULL COMMENT 'Dernier intervalle de 30 s utilisé, pour refuser un code déjà employé.' AFTER `dateActivationTotp`;

ALTER TABLE `sessions`
  ADD COLUMN `jetonPrecedentHash` CHAR(64) NULL COMMENT 'Jeton remplacé à la dernière rotation. Sa réutilisation tardive révoque la session.' AFTER `jetonRafraichissementHash`,
  ADD COLUMN `dateRotation` DATETIME(3) NULL COMMENT 'Dernière rotation du jeton.' AFTER `jetonPrecedentHash`,
  ADD UNIQUE KEY `uqSessionsJetonPrecedentHash` (`jetonPrecedentHash`);

CREATE TABLE `verrous` (
  `code` VARCHAR(40) NOT NULL COMMENT 'Ressource à traiter une transaction à la fois (audit).',
  `dateCreation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Date de création de la ligne (UTC).',
  PRIMARY KEY (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Lignes verrouillées par SELECT ... FOR UPDATE pour mettre en série des traitements.';

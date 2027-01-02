ALTER TABLE `envoisMessages`
  ADD COLUMN `contenuChiffre` BLOB NULL COMMENT 'Destination et texte chiffrés, gardés jusqu''à l''envoi réussi.' AFTER `destinationMasquee`,
  ADD COLUMN `dateProchainEssai` DATETIME(3) NULL COMMENT 'Prochaine tentative.' AFTER `derniereErreur`,
  ADD COLUMN `dateLimite` DATETIME(3) NULL COMMENT 'Le message n''est plus envoyé après cette date.' AFTER `dateProchainEssai`,
  ADD KEY `idxEnvoisMessagesStatutDateProchainEssai` (`statut`, `dateProchainEssai`);

ALTER TABLE `notifications`
  ADD COLUMN `code` VARCHAR(60) NOT NULL COMMENT 'Événement annoncé (achatTermine).' AFTER `categorie`;

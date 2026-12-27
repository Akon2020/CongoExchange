ALTER TABLE `modificationsParametres`
  MODIFY COLUMN `idParametre` BIGINT UNSIGNED NULL COMMENT 'Paramètre modifié. Vide quand la demande porte sur une autre table.',
  ADD COLUMN `entite` VARCHAR(40) NOT NULL DEFAULT 'parametres' COMMENT 'Table modifiée (parametres, devises, pays, cryptoReseaux).' AFTER `idParametre`,
  ADD COLUMN `idEntite` BIGINT UNSIGNED NULL COMMENT 'Ligne modifiée. Vide pour une création qui n''est pas encore appliquée.' AFTER `entite`,
  ADD COLUMN `nature` ENUM('modification','creation') NOT NULL DEFAULT 'modification' COMMENT 'Changement de valeurs ou nouvelle ligne.' AFTER `idEntite`,
  ADD COLUMN `section` VARCHAR(40) NOT NULL COMMENT 'Écran de réglage d''où vient la demande (tauxFrais, reglesLimites).' AFTER `nature`,
  ADD COLUMN `libelle` VARCHAR(160) NOT NULL COMMENT 'Nom du réglage au moment de la demande.' AFTER `section`,
  MODIFY COLUMN `ancienneValeur` JSON NOT NULL COMMENT 'Champs et valeurs avant. Vide pour une création.',
  MODIFY COLUMN `nouvelleValeur` JSON NOT NULL COMMENT 'Champs et valeurs demandés.',
  ADD KEY `idxModificationsParametresEntiteIdEntite` (`entite`, `idEntite`),
  ADD CONSTRAINT `chkModificationsParametres2` CHECK ((`entite` = 'parametres') = (`idParametre` IS NOT NULL)),
  COMMENT = 'Demandes de modification des paramètres et des référentiels, approbation et historique, avec retour arrière possible.';

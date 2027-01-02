ALTER TABLE `relevesOperateurs`
  ADD COLUMN `dateDebut` DATETIME(3) NOT NULL COMMENT 'Début de la journée, à l''heure locale du compte marchand (UTC).' AFTER `dateJournee`;

ALTER TABLE `lignesReleves`
  ADD KEY `idxLignesRelevesIdTransactionOperateur` (`idTransactionOperateur`);

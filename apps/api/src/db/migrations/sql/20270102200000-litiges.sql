ALTER TABLE `litiges`
  ADD COLUMN `controles` JSON NULL COMMENT 'Vérifications cochées pendant l''analyse.' AFTER `origine`,
  ADD COLUMN `dateAssignation` DATETIME(3) NULL COMMENT 'Première prise en charge.' AFTER `idMembreAssigne`;

ALTER TABLE `remboursements`
  ADD COLUMN `idCompteMarchand` BIGINT UNSIGNED NULL COMMENT 'Compte marchand qui a payé le client.' AFTER `idCompteMobileMoney`,
  ADD COLUMN `idCryptoReseau` BIGINT UNSIGNED NULL COMMENT 'Réseau, pour un remboursement en crypto.' AFTER `adresseCrypto`,
  ADD COLUMN `motifRefus` VARCHAR(255) NULL COMMENT 'Motif du refus par Finance.' AFTER `idTransactionExterne`,
  ADD KEY `idxRemboursementsIdTransactionExterne` (`idTransactionExterne`),
  ADD CONSTRAINT `fkRemboursementsIdCompteMarchand` FOREIGN KEY (`idCompteMarchand`) REFERENCES `comptesMarchands` (`idCompteMarchand`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD CONSTRAINT `fkRemboursementsIdCryptoReseau` FOREIGN KEY (`idCryptoReseau`) REFERENCES `cryptoReseaux` (`idCryptoReseau`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD CONSTRAINT `chkRemboursements3` CHECK ((adresseCrypto IS NULL) = (idCryptoReseau IS NULL));

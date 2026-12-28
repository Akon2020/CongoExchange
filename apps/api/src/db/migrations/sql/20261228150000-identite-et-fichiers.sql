ALTER TABLE `verificationsIdentite`
  ADD COLUMN `idPaysDocument` BIGINT UNSIGNED NULL COMMENT 'Pays d''émission du document.' AFTER `typeDocument`;
ALTER TABLE `verificationsIdentite` ADD CONSTRAINT `fkVerificationsIdentiteIdPaysDocument` FOREIGN KEY (`idPaysDocument`) REFERENCES `pays` (`idPays`) ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE `fichiers`
  ADD KEY `idxFichiersDateSuppressionPrevue` (`dateSuppressionPrevue`);

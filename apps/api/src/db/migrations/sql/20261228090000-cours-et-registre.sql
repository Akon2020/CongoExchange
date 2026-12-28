ALTER TABLE `cryptomonnaies`
  ADD COLUMN `identifiantCours` VARCHAR(60) NULL COMMENT 'Identifiant de la crypto chez le fournisseur de cours. Vide : cours non suivi.' AFTER `ordreAffichage`;

ALTER TABLE `coursCrypto`
  ADD COLUMN `plusHaut24hUsd` DECIMAL(36,18) NULL COMMENT 'Prix le plus haut sur 24 heures.' AFTER `capitalisationUsd`,
  ADD COLUMN `plusBas24hUsd` DECIMAL(36,18) NULL COMMENT 'Prix le plus bas sur 24 heures.' AFTER `plusHaut24hUsd`,
  ADD COLUMN `rangCapitalisation` INT UNSIGNED NULL COMMENT 'Rang mondial par capitalisation.' AFTER `plusBas24hUsd`;

-- Une clé unique accepte plusieurs lignes dont une colonne est vide : l'ancienne laissait créer deux fois le même compte.
ALTER TABLE `comptesRegistre`
  DROP KEY `uqComptesRegistreTypeIdUtilisateurIdCryptoCodeDevise`,
  ADD UNIQUE KEY `uqComptesRegistreIdentite` (`type`, (COALESCE(`idUtilisateur`, 0)), (COALESCE(`idCrypto`, 0)), (COALESCE(`codeDevise`, '')), (COALESCE(`idCompteMarchand`, 0)), (COALESCE(`idAdresseReserve`, 0)));

ALTER TABLE `detailsAchats`
  ADD KEY `idxDetailsAchatsIdTransactionMobileMoney` (`idTransactionMobileMoney`),
  ADD KEY `idxDetailsAchatsTxidEnvoi` (`txidEnvoi`);

ALTER TABLE `detailsVentes`
  ADD KEY `idxDetailsVentesTxidReception` (`txidReception`),
  ADD KEY `idxDetailsVentesIdTransactionPaiement` (`idTransactionPaiement`);

ALTER TABLE `detailsRetraits`
  ADD KEY `idxDetailsRetraitsTxid` (`txid`);

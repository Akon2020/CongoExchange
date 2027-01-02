-- Données que l'interface ne crée pas, ou seulement après une approbation : cours, compte marchand et
-- réserve. À charger juste avant les parcours, car un cours trop ancien bloque les opérations.
INSERT INTO coursCrypto (idCrypto, prixUsd, dateCours)
  SELECT idCrypto, IF(symbole = 'USDT', 1, 40000), UTC_TIMESTAMP(3) FROM cryptomonnaies WHERE symbole IN ('USDT', 'BTC');
INSERT IGNORE INTO comptesMarchands (idOperateurPays, numero, nomTitulaire) VALUES (1, '+243990000210', 'Fold Company SARL');
INSERT IGNORE INTO adressesReserve (idCryptoReseau, adresse, libelle)
  VALUES (1, 'TMuA6YqfCeX8EhbfYEg5y7S4DqzSJireY9', 'Réserve');

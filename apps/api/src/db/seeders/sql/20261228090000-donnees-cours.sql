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

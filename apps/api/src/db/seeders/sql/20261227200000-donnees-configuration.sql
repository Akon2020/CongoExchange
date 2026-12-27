INSERT INTO `verrous` (`code`) VALUES
('configuration');

-- Aide affichée sous les réglages, reprise des maquettes.
UPDATE `parametres` SET `description` = 'Montant le plus bas accepté pour un achat.' WHERE `cle` = 'limites.achat.minimum';
UPDATE `parametres` SET `description` = 'Au-delà, l''ordre est refusé.' WHERE `cle` = 'limites.achat.maximum';
UPDATE `parametres` SET `description` = 'Le client doit avoir un niveau 1 au minimum.' WHERE `cle` = 'retraits.identiteObligatoire';
UPDATE `parametres` SET `description` = 'Envoyé par email à chaque retrait.' WHERE `cle` = 'retraits.codeConfirmation';
UPDATE `parametres` SET `description` = 'Retraits au-delà de ce montant.' WHERE `cle` = 'retraits.seuilSuperAdmin';
UPDATE `parametres` SET `description` = 'Les transferts au-delà sont bloqués pour contrôle.' WHERE `cle` = 'envois.seuilControle';
UPDATE `parametres` SET `description` = 'Après ce délai, l''ordre expire.' WHERE `cle` = 'ordres.delaiPaiementMinutes';
UPDATE `parametres` SET `description` = 'Au-delà, l''ordre passe en retard.' WHERE `cle` = 'ordres.delaiCibleMinutes';
UPDATE `parametres` SET `description` = 'Bloque achats, ventes, dépôts et retraits. La consultation reste possible.' WHERE `cle` = 'maintenance.active';
UPDATE `parametres` SET `description` = 'Visible sur le site et l''application.' WHERE `cle` = 'maintenance.message';
UPDATE `parametres` SET `description` = 'Le client peut la changer.' WHERE `cle` = 'affichage.deviseDefaut';
UPDATE `parametres` SET `description` = 'En dessous, l''application demande une mise à jour.' WHERE `cle` = 'mobile.versionMinimale';
UPDATE `parametres` SET `description` = 'Bloque l''usage tant que la mise à jour n''est pas faite.' WHERE `cle` = 'mobile.miseAJourForcee';

-- Variables qu'un modèle de message peut utiliser.
UPDATE `modelesMessages` SET `variables` = '["prenom", "code", "minutes"]' WHERE `code` = 'codeVerification';
UPDATE `modelesMessages` SET `variables` = '["prenom", "montant", "crypto", "reference"]' WHERE `code` = 'achatTermine';
UPDATE `modelesMessages` SET `variables` = '["reference"]' WHERE `code` = 'paiementEnVerification';
UPDATE `modelesMessages` SET `variables` = '["code"]' WHERE `code` = 'codeRetrait';
UPDATE `modelesMessages` SET `variables` = '["prenom", "motif"]' WHERE `code` = 'identiteRefusee';
UPDATE `modelesMessages` SET `variables` = '["prenom", "lien", "minutes"]' WHERE `code` = 'reinitialisationMotDePasse';
UPDATE `modelesMessages` SET `variables` = '["prenom"]' WHERE `code` = 'motDePasseModifie';
UPDATE `modelesMessages` SET `variables` = '["prenom", "invitant", "role", "lien", "heures"]' WHERE `code` = 'invitationEquipe';

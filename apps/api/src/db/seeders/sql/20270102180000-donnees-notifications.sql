-- Notifications : le même texte sert dans l'application et sur le téléphone.
UPDATE `modelesMessages` SET `canal` = 'application' WHERE `code` = 'paiementEnVerification' AND `canal` = 'push';

INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`, `variables`) VALUES
('paiementEnVerification', 'application', 'en', 'Payment being checked', 'Order {{reference}}: we are confirming your payment.', '["reference"]'),
('achatTermine', 'application', 'fr', 'Achat terminé', 'Vos {{montant}} {{crypto}} ont été envoyés. Référence : {{reference}}.', '["montant", "crypto", "reference"]'),
('achatTermine', 'application', 'en', 'Purchase complete', 'Your {{montant}} {{crypto}} have been sent. Reference: {{reference}}.', '["montant", "crypto", "reference"]'),
('venteTerminee', 'application', 'fr', 'Vente terminée', '{{montant}} {{crypto}} envoyés sur votre compte Mobile Money. Référence : {{reference}}.', '["montant", "crypto", "reference"]'),
('venteTerminee', 'application', 'en', 'Sale complete', '{{montant}} {{crypto}} sent to your Mobile Money account. Reference: {{reference}}.', '["montant", "crypto", "reference"]'),
('envoiRecu', 'application', 'fr', 'Vous avez reçu {{montant}} {{crypto}}', '{{expediteur}} vous les a envoyés. Référence : {{reference}}.', '["expediteur", "montant", "crypto", "reference"]'),
('envoiRecu', 'application', 'en', 'You received {{montant}} {{crypto}}', 'Sent by {{expediteur}}. Reference: {{reference}}.', '["expediteur", "montant", "crypto", "reference"]'),
('envoiTermine', 'application', 'fr', 'Envoi terminé', 'Vos {{montant}} {{crypto}} ont été remis au destinataire. Référence : {{reference}}.', '["montant", "crypto", "reference"]'),
('envoiTermine', 'application', 'en', 'Transfer complete', 'Your {{montant}} {{crypto}} have reached the recipient. Reference: {{reference}}.', '["montant", "crypto", "reference"]'),
('retraitEnvoye', 'application', 'fr', 'Retrait envoyé', '{{montant}} {{crypto}} ont été envoyés vers l''adresse {{adresse}}.', '["montant", "crypto", "reference", "adresse", "txid"]'),
('retraitEnvoye', 'application', 'en', 'Withdrawal sent', '{{montant}} {{crypto}} have been sent to the address {{adresse}}.', '["montant", "crypto", "reference", "adresse", "txid"]'),
('operationRejetee', 'application', 'fr', 'Opération refusée', 'Votre opération {{reference}} a été refusée : {{motif}}.', '["montant", "crypto", "reference", "motif"]'),
('operationRejetee', 'application', 'en', 'Transaction declined', 'Your transaction {{reference}} was declined: {{motif}}.', '["montant", "crypto", "reference", "motif"]'),
('operationExpiree', 'application', 'fr', 'Opération annulée', 'Le délai de votre opération {{reference}} de {{montant}} {{crypto}} est dépassé.', '["montant", "crypto", "reference"]'),
('operationExpiree', 'application', 'en', 'Transaction cancelled', 'Your transaction {{reference}} of {{montant}} {{crypto}} has timed out.', '["montant", "crypto", "reference"]'),
('precisionDemandee', 'application', 'fr', 'Une précision est nécessaire', 'Votre opération {{reference}} : {{motif}}', '["montant", "crypto", "reference", "motif"]'),
('precisionDemandee', 'application', 'en', 'We need more details', 'Your transaction {{reference}}: {{motif}}', '["montant", "crypto", "reference", "motif"]'),
('nouvelleConnexion', 'application', 'fr', 'Nouvelle connexion', '{{appareil}}. Si ce n''est pas vous, changez votre mot de passe.', '["appareil"]'),
('nouvelleConnexion', 'application', 'en', 'New sign-in', '{{appareil}}. If this was not you, change your password.', '["appareil"]'),
('nouvelleConnexion', 'email', 'fr', 'Nouvelle connexion à votre compte', 'Bonjour {{prenom}}, votre compte vient d''être ouvert sur un nouvel appareil : {{appareil}}. Si ce n''est pas vous, changez votre mot de passe et contactez l''assistance.', '["prenom", "appareil"]'),
('nouvelleConnexion', 'email', 'en', 'New sign-in to your account', 'Hello {{prenom}}, your account has just been opened on a new device: {{appareil}}. If this was not you, change your password and contact support.', '["prenom", "appareil"]'),
('motDePasseModifie', 'application', 'fr', 'Mot de passe modifié', 'Vos autres appareils ont été déconnectés.', '[]'),
('motDePasseModifie', 'application', 'en', 'Password changed', 'Your other devices have been signed out.', '[]'),
('identiteValidee', 'application', 'fr', 'Identité vérifiée', 'Vos nouveaux plafonds s''appliquent dès maintenant.', '[]'),
('identiteValidee', 'application', 'en', 'Identity verified', 'Your new limits apply from now on.', '[]'),
('identiteRefusee', 'application', 'fr', 'Vérification d''identité refusée', '{{motif}}. Vous pouvez renvoyer vos documents.', '["motif"]'),
('identiteRefusee', 'application', 'en', 'Identity check declined', '{{motif}}. You can send your documents again.', '["motif"]'),
('identiteDocumentDemande', 'application', 'fr', 'Un nouveau document est nécessaire', '{{motif}}. Renvoyez vos photos depuis votre profil.', '["motif"]'),
('identiteDocumentDemande', 'application', 'en', 'A new document is needed', '{{motif}}. Send your photos again from your profile.', '["motif"]');

INSERT INTO `tachesPlanifiees` (`code`, `description`, `frequence`) VALUES
('messages.relancer', 'Relance les emails et les notifications non envoyés', '* * * * *');

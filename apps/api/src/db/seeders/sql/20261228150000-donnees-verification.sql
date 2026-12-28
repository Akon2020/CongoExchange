INSERT INTO `parametres` (`cle`, `valeur`, `typeValeur`, `unite`, `groupe`, `libelle`, `estSensible`, `estPublic`) VALUES
('kyc.delaiCibleHeures', '24', 'duree', 'h', 'kyc', 'Délai de vérification annoncé aux clients', 0, 1);

INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`, `variables`) VALUES
('identiteRefusee', 'email', 'en', 'Identity check declined', 'Hello {{prenom}}, your identity check was declined: {{motif}}. You can send your documents again.', '["prenom", "motif"]'),
('identiteValidee', 'email', 'fr', 'Votre identité est vérifiée', 'Bonjour {{prenom}}, votre identité est vérifiée. Vos nouveaux plafonds s''appliquent dès maintenant.', '["prenom"]'),
('identiteValidee', 'email', 'en', 'Your identity is verified', 'Hello {{prenom}}, your identity is verified. Your new limits apply from now on.', '["prenom"]'),
('identiteDocumentDemande', 'email', 'fr', 'Un nouveau document est nécessaire', 'Bonjour {{prenom}}, nous avons besoin d''un nouveau document pour vérifier votre identité : {{motif}}. Renvoyez vos photos depuis votre profil.', '["prenom", "motif"]'),
('identiteDocumentDemande', 'email', 'en', 'A new document is needed', 'Hello {{prenom}}, we need a new document to check your identity: {{motif}}. Send your photos again from your profile.', '["prenom", "motif"]');

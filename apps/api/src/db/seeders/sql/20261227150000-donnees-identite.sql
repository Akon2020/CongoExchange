INSERT INTO `verrous` (`code`) VALUES
('audit');

INSERT INTO `parametres` (`cle`, `valeur`, `typeValeur`, `unite`, `groupe`, `libelle`, `estSensible`, `estPublic`) VALUES
('sessions.dureeMaximaleJours', '30', 'duree', 'j', 'sessions', 'Durée maximale d''une session', 0, 0),
('codes.dureeValiditeMinutes', '10', 'duree', 'min', 'sessions', 'Validité d''un code reçu par email', 0, 1),
('codes.delaiRenvoiSecondes', '60', 'duree', 's', 'sessions', 'Attente avant de renvoyer un code', 0, 1),
('codes.essaisMaximum', '5', 'nombre', NULL, 'sessions', 'Essais par code reçu', 0, 0),
('codes.envoisMaximumParHeure', '5', 'nombre', NULL, 'sessions', 'Codes envoyés par heure et par compte', 0, 0),
('motDePasse.longueurMinimaleClient', '8', 'nombre', NULL, 'sessions', 'Longueur minimale du mot de passe d''un client', 0, 1),
('motDePasse.longueurMinimaleEquipe', '12', 'nombre', NULL, 'sessions', 'Longueur minimale du mot de passe d''un membre', 0, 1),
('motDePasse.lienValiditeMinutes', '30', 'duree', 'min', 'sessions', 'Validité du lien de réinitialisation', 0, 1);

INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`) VALUES
('codeVerification', 'email', 'en', 'Your verification code', 'Hello {{prenom}}, your code is {{code}}. It expires in {{minutes}} minutes. Do not share it with anyone.'),
('reinitialisationMotDePasse', 'email', 'fr', 'Choisir un nouveau mot de passe', 'Bonjour {{prenom}}, ouvrez ce lien pour choisir un nouveau mot de passe : {{lien}}\n\nIl est valable {{minutes}} minutes et ne fonctionne qu''une fois. Si vous n''avez rien demandé, ignorez ce message.'),
('reinitialisationMotDePasse', 'email', 'en', 'Choose a new password', 'Hello {{prenom}}, open this link to choose a new password: {{lien}}\n\nIt is valid for {{minutes}} minutes and works only once. If you did not request it, ignore this message.'),
('motDePasseModifie', 'email', 'fr', 'Votre mot de passe a été modifié', 'Bonjour {{prenom}}, le mot de passe de votre compte vient d''être modifié et vos autres appareils ont été déconnectés. Si ce n''est pas vous, réinitialisez votre mot de passe et contactez l''assistance.'),
('motDePasseModifie', 'email', 'en', 'Your password has been changed', 'Hello {{prenom}}, the password of your account has just been changed and your other devices have been signed out. If this was not you, reset your password and contact support.'),
('invitationEquipe', 'email', 'fr', 'Invitation à rejoindre l''équipe', 'Bonjour {{prenom}}, {{invitant}} vous invite à rejoindre le back-office en tant que {{role}}. Ouvrez ce lien pour choisir votre mot de passe : {{lien}}\n\nIl est valable {{heures}} heures.'),
('invitationEquipe', 'email', 'en', 'Invitation to join the team', 'Hello {{prenom}}, {{invitant}} invites you to join the back office as {{role}}. Open this link to choose your password: {{lien}}\n\nIt is valid for {{heures}} hours.');

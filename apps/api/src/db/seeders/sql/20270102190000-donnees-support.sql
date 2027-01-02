-- Assistance : annonces faites au client.
INSERT INTO `modelesMessages` (`code`, `canal`, `langue`, `objet`, `contenu`, `variables`) VALUES
('reponseAssistance', 'application', 'fr', 'L''assistance vous a répondu', 'Demande {{ticket}} : {{sujet}}.', '["ticket", "sujet"]'),
('reponseAssistance', 'application', 'en', 'Support has replied', 'Request {{ticket}}: {{sujet}}.', '["ticket", "sujet"]'),
('reponseAssistance', 'email', 'fr', 'Réponse à votre demande {{ticket}}', 'Bonjour {{prenom}}, l''assistance a répondu à votre demande {{ticket}} ({{sujet}}). Connectez-vous à Congo Exchange, puis ouvrez Assistance pour lire la réponse.', '["prenom", "ticket", "sujet"]'),
('reponseAssistance', 'email', 'en', 'Reply to your request {{ticket}}', 'Hello {{prenom}}, support has replied to your request {{ticket}} ({{sujet}}). Sign in to Congo Exchange, then open Support to read the reply.', '["prenom", "ticket", "sujet"]'),
('demandeResolue', 'application', 'fr', 'Demande résolue', 'Votre demande {{ticket}} est résolue : {{sujet}}. Vous pouvez y répondre pour la rouvrir.', '["ticket", "sujet"]'),
('demandeResolue', 'application', 'en', 'Request resolved', 'Your request {{ticket}} is resolved: {{sujet}}. You can reply to reopen it.', '["ticket", "sujet"]');

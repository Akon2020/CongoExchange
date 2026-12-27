import { Router, type RequestHandler } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import { creerControleurSecurite } from '../compte/securite.controller';
import { corpsPreferences, corpsProfil } from './equipe.schema';

/** « Mon profil » : ouvert à tout membre connecté, quel que soit son rôle. */
export function creerRouteurProfil(contexte: Contexte, { equipe }: Gardes, limite: RequestHandler): Router {
  const { membres, securite } = contexte;
  const controleur = creerControleurSecurite(contexte);
  const routeur = Router();
  routeur.get('/', equipe, async (req, res) => {
    res.json(await membres.lireProfil(sessionDe(req).titulaire.id));
  });
  routeur.patch('/', equipe, async (req, res) => {
    const valeurs = corpsProfil.parse(req.body);
    res.json(await membres.modifierProfil(sessionDe(req).titulaire.id, valeurs, lireInfosRequete(req)));
  });
  routeur.get('/securite', equipe, async (req, res) => {
    res.json(await securite.lire(sessionDe(req)));
  });
  routeur.get('/notifications', equipe, async (req, res) => {
    res.json({ donnees: await membres.lirePreferences(sessionDe(req).titulaire.id) });
  });
  routeur.put('/notifications', equipe, async (req, res) => {
    const { donnees } = corpsPreferences.parse(req.body);
    res.json({ donnees: await membres.modifierPreferences(sessionDe(req).titulaire.id, donnees) });
  });
  routeur.post('/mot-de-passe', limite, equipe, controleur.changerMotDePasse);
  routeur.get('/sessions', equipe, controleur.listerSessions);
  routeur.delete('/sessions', equipe, controleur.fermerAutresSessions);
  routeur.delete('/sessions/:idSession', equipe, controleur.fermerSession);
  routeur.post('/totp/preparation', limite, equipe, controleur.preparerTotp);
  routeur.post('/totp/activation', limite, equipe, controleur.activerTotp);
  routeur.post('/codes-secours', limite, equipe, controleur.regenererCodesSecours);
  return routeur;
}

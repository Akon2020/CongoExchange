import { Router, type RequestHandler, type Response } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { corpsConnexion, corpsEmail, corpsReinitialisation } from '../auth/auth.schema';
import type { CookiesSession } from '../auth/cookies';
import { creerCycleSession, presenterJetons } from '../auth/reponseSession';
import {
  corpsAcceptation,
  corpsActivationEquipe,
  corpsJetonInvitation,
  corpsValidationTotp,
} from './equipe.schema';
import type { ResultatConnexionEquipe } from './equipeAuth.service';

export function creerRouteurAuthEquipe(
  contexte: Contexte,
  cookies: CookiesSession,
  limite: RequestHandler,
): Router {
  const { authEquipe, invitations } = contexte;
  const cycle = creerCycleSession(contexte, cookies, 'equipe');
  const routeur = Router();

  // Le back-office n'existe que sur le web : ses jetons sont toujours en cookies.
  const repondre = (res: Response, resultat: ResultatConnexionEquipe) => {
    if (resultat.etape !== 'terminee') {
      res.json(resultat);
      return;
    }
    const { jetons, ...reste } = resultat;
    res.json({ ...reste, ...presenterJetons(res, cookies, 'equipe', { plateforme: 'backoffice' }, jetons) });
  };

  routeur.post('/connexion', limite, async (req, res) => {
    const { email, motDePasse } = corpsConnexion.parse(req.body);
    repondre(res, await authEquipe.connecter(email, motDePasse, lireInfosRequete(req)));
  });
  routeur.post('/connexion/validation', limite, async (req, res) => {
    const { jetonEtape, code } = corpsValidationTotp.parse(req.body);
    repondre(res, await authEquipe.validerTotp(jetonEtape, code, lireInfosRequete(req)));
  });
  routeur.post('/totp/activation', limite, async (req, res) => {
    const { jetonEtape, jetonActivation, code } = corpsActivationEquipe.parse(req.body);
    repondre(res, await authEquipe.activerTotp(jetonEtape, jetonActivation, code, lireInfosRequete(req)));
  });
  routeur.post('/invitation', limite, async (req, res) => {
    res.json(await invitations.consulter(corpsJetonInvitation.parse(req.body).jeton));
  });
  routeur.post('/invitation/acceptation', limite, async (req, res) => {
    const { jeton, motDePasse } = corpsAcceptation.parse(req.body);
    repondre(res, await authEquipe.rejoindre(jeton, motDePasse, lireInfosRequete(req)));
  });
  routeur.post('/rafraichissement', cycle.rafraichir);
  routeur.post('/deconnexion', cycle.deconnecter);
  routeur.post('/mot-de-passe-oublie', limite, (req, res) => {
    authEquipe.demanderReinitialisation(corpsEmail.parse(req.body).email);
    res.status(202).end();
  });
  routeur.post('/reinitialisation', limite, async (req, res) => {
    const { jeton, motDePasse } = corpsReinitialisation.parse(req.body);
    await authEquipe.reinitialiserMotDePasse(jeton, motDePasse, lireInfosRequete(req));
    res.status(204).end();
  });
  return routeur;
}

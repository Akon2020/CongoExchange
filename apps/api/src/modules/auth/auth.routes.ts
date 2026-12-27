import { Router, type RequestHandler } from 'express';
import type { Contexte } from '../../contexte';
import { creerControleurAuth } from './auth.controller';
import type { CookiesSession } from './cookies';

export function creerRouteurAuth(contexte: Contexte, cookies: CookiesSession, limite: RequestHandler): Router {
  const controleur = creerControleurAuth(contexte, cookies);
  const routeur = Router();
  routeur.post('/inscription', limite, controleur.inscrire);
  routeur.patch('/inscription/email', limite, controleur.changerEmail);
  routeur.post('/inscription/verification', limite, controleur.verifierEmail);
  routeur.post('/connexion', limite, controleur.connecter);
  routeur.post('/connexion/validation', limite, controleur.validerConnexion);
  routeur.post('/renvoi-code', limite, controleur.renvoyerCode);
  routeur.post('/rafraichissement', controleur.rafraichir);
  routeur.post('/deconnexion', controleur.deconnecter);
  routeur.post('/mot-de-passe-oublie', limite, controleur.demanderReinitialisation);
  routeur.post('/mot-de-passe-oublie/verification', limite, controleur.verifierCodeReinitialisation);
  routeur.post('/reinitialisation', limite, controleur.reinitialiser);
  return routeur;
}

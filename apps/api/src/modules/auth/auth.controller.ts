import type { Request, Response } from 'express';
import type { Contexte } from '../../contexte';
import { masquerEmail } from '../../lib/masquage';
import { estMobile, lireInfosRequete, type InfosRequete } from '../../lib/requete';
import {
  corpsChangementEmail,
  corpsCodeReinitialisation,
  corpsConnexion,
  corpsEmail,
  corpsInscription,
  corpsJetonEtape,
  corpsReinitialisation,
  corpsValidation,
  corpsVerificationEmail,
} from './auth.schema';
import type { ResultatConnexion } from './auth.service';
import type { CookiesSession } from './cookies';
import { creerCycleSession, presenterJetons } from './reponseSession';

export function creerControleurAuth(contexte: Contexte, cookies: CookiesSession) {
  const { auth, configuration } = contexte;

  const repondre = (res: Response, infos: InfosRequete, resultat: ResultatConnexion) => {
    if (resultat.etape !== 'terminee') {
      res.json(resultat);
      return;
    }
    const { jetons, identifiantAppareil } = resultat;
    const corps = { etape: 'terminee', ...presenterJetons(res, cookies, 'client', infos, jetons) };
    if (estMobile(infos.plateforme)) {
      res.json({ ...corps, identifiantAppareil });
    } else {
      cookies.poserAppareil(res, identifiantAppareil);
      res.json(corps);
    }
  };

  return {
    ...creerCycleSession(contexte, cookies, 'client'),

    inscrire: async (req: Request, res: Response) => {
      const donnees = corpsInscription.parse(req.body);
      res.status(201).json(await auth.inscrire(donnees, lireInfosRequete(req)));
    },
    changerEmail: async (req: Request, res: Response) => {
      const { jetonEtape, email } = corpsChangementEmail.parse(req.body);
      res.json(await auth.changerEmailInscription(jetonEtape, email));
    },
    verifierEmail: async (req: Request, res: Response) => {
      const { jetonEtape, code } = corpsVerificationEmail.parse(req.body);
      const infos = lireInfosRequete(req);
      repondre(res, infos, await auth.validerEtape(jetonEtape, code, ['verificationEmail'], infos));
    },
    connecter: async (req: Request, res: Response) => {
      const { email, motDePasse } = corpsConnexion.parse(req.body);
      const infos = lireInfosRequete(req);
      repondre(res, infos, await auth.connecter(email, motDePasse, infos));
    },
    validerConnexion: async (req: Request, res: Response) => {
      const { jetonEtape, code } = corpsValidation.parse(req.body);
      const infos = lireInfosRequete(req);
      repondre(res, infos, await auth.validerEtape(jetonEtape, code, ['codeConnexion', 'totp'], infos));
    },
    renvoyerCode: async (req: Request, res: Response) => {
      res.json(await auth.renvoyerCode(corpsJetonEtape.parse(req.body).jetonEtape));
    },
    demanderReinitialisation: async (req: Request, res: Response) => {
      const { email } = corpsEmail.parse(req.body);
      const mobile = estMobile(lireInfosRequete(req).plateforme);
      auth.demanderReinitialisation(email, mobile ? 'code' : 'lien');
      res.status(202).json({
        destination: masquerEmail(email),
        secondesAvantRenvoi: await configuration.lire('codes.delaiRenvoiSecondes'),
        minutesValidite: await configuration.lire(
          mobile ? 'codes.dureeValiditeMinutes' : 'motDePasse.lienValiditeMinutes',
        ),
      });
    },
    verifierCodeReinitialisation: async (req: Request, res: Response) => {
      const { email, code } = corpsCodeReinitialisation.parse(req.body);
      res.json({ jeton: await auth.verifierCodeReinitialisation(email, code) });
    },
    reinitialiser: async (req: Request, res: Response) => {
      const { jeton, motDePasse } = corpsReinitialisation.parse(req.body);
      await auth.reinitialiserMotDePasse(jeton, motDePasse, lireInfosRequete(req));
      res.status(204).end();
    },
  };
}

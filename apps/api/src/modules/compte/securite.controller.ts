import type { Request, Response } from 'express';
import type { Contexte } from '../../contexte';
import { MembreEquipe } from '../../db/models';
import { lireInfosRequete } from '../../lib/requete';
import { sessionDe } from '../../middlewares/authentification';
import { corpsActivationTotp, corpsConfirmation, corpsMotDePasse, parametresSession } from './compte.schema';

/** Actions de sécurité communes à l'espace client et au profil d'un membre. */
export function creerControleurSecurite({ securite, auth, authEquipe }: Contexte) {
  return {
    changerMotDePasse: async (req: Request, res: Response) => {
      const { motDePasseActuel, nouveauMotDePasse } = corpsMotDePasse.parse(req.body);
      const infos = lireInfosRequete(req);
      const compte = await securite.changerMotDePasse(
        sessionDe(req),
        motDePasseActuel,
        nouveauMotDePasse,
        infos,
      );
      if (compte instanceof MembreEquipe) authEquipe.annoncerMotDePasseModifie(compte);
      else auth.annoncerMotDePasseModifie(compte);
      res.status(204).end();
    },
    listerSessions: async (req: Request, res: Response) => {
      res.json({ donnees: await securite.listerSessions(sessionDe(req)) });
    },
    fermerSession: async (req: Request, res: Response) => {
      await securite.fermerSession(sessionDe(req), parametresSession.parse(req.params).idSession);
      res.status(204).end();
    },
    fermerAutresSessions: async (req: Request, res: Response) => {
      await securite.fermerAutresSessions(sessionDe(req));
      res.status(204).end();
    },
    preparerTotp: async (req: Request, res: Response) => {
      const confirmation = corpsConfirmation.parse(req.body);
      res.json(await securite.preparerTotp(sessionDe(req), confirmation, lireInfosRequete(req)));
    },
    activerTotp: async (req: Request, res: Response) => {
      const { jetonActivation, code } = corpsActivationTotp.parse(req.body);
      const infos = lireInfosRequete(req);
      res.json({ codesSecours: await securite.activerTotp(sessionDe(req), jetonActivation, code, infos) });
    },
    desactiverTotp: async (req: Request, res: Response) => {
      await securite.desactiverTotp(sessionDe(req), corpsConfirmation.parse(req.body), lireInfosRequete(req));
      res.status(204).end();
    },
    regenererCodesSecours: async (req: Request, res: Response) => {
      const confirmation = corpsConfirmation.parse(req.body);
      const infos = lireInfosRequete(req);
      res.json({ codesSecours: await securite.regenererCodesSecours(sessionDe(req), confirmation, infos) });
    },
  };
}

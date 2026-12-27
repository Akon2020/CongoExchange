import { Router, type Request } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import {
  corpsInvitation,
  corpsMotif,
  corpsRole,
  parametresInvitation,
  parametresMembre,
} from './equipe.schema';
import type { ActionMembre } from './membres.service';

const ACTIONS: [string, ActionMembre][] = [
  ['/membres/:idMembre/suspension', 'suspendre'],
  ['/membres/:idMembre/reactivation', 'reactiver'],
  ['/membres/:idMembre/desactivation', 'desactiver'],
  ['/membres/:idMembre/reinitialisation-totp', 'reinitialiserTotp'],
];

export function creerRouteurEquipe({ membres, invitations }: Contexte, { permission }: Gardes): Router {
  const voir = permission('equipe.voir', 'lecture');
  const gerer = permission('equipe.gerer', 'complet');
  const auteur = (req: Request) => sessionDe(req).titulaire.id;
  const routeur = Router();

  routeur.get('/membres', voir, async (_req, res) => {
    res.json({ donnees: await membres.lister() });
  });
  routeur.get('/roles', voir, async (_req, res) => {
    res.json(await membres.listerRoles());
  });
  routeur.patch('/membres/:idMembre', gerer, async (req, res) => {
    const { idMembre } = parametresMembre.parse(req.params);
    const { codeRole, motif } = corpsRole.parse(req.body);
    await membres.changerRole(idMembre, codeRole, {
      idAuteur: auteur(req),
      motif,
      infos: lireInfosRequete(req),
    });
    res.status(204).end();
  });
  for (const [chemin, action] of ACTIONS) {
    routeur.post(chemin, gerer, async (req, res) => {
      const { idMembre } = parametresMembre.parse(req.params);
      const { motif } = corpsMotif.parse(req.body);
      await membres.agir(idMembre, action, { idAuteur: auteur(req), motif, infos: lireInfosRequete(req) });
      res.status(204).end();
    });
  }
  routeur.get('/invitations', voir, async (_req, res) => {
    res.json({ donnees: await invitations.lister() });
  });
  routeur.post('/invitations', gerer, async (req, res) => {
    const donnees = corpsInvitation.parse(req.body);
    res.status(201).json(await invitations.inviter(donnees, auteur(req), lireInfosRequete(req)));
  });
  routeur.post('/invitations/:idInvitation/renvoi', gerer, async (req, res) => {
    const { idInvitation } = parametresInvitation.parse(req.params);
    const emailEnvoye = await invitations.renvoyer(idInvitation, auteur(req), lireInfosRequete(req));
    res.json({ idInvitation, emailEnvoye });
  });
  routeur.delete('/invitations/:idInvitation', gerer, async (req, res) => {
    const { idInvitation } = parametresInvitation.parse(req.params);
    await invitations.annuler(idInvitation, auteur(req), lireInfosRequete(req));
    res.status(204).end();
  });
  return routeur;
}

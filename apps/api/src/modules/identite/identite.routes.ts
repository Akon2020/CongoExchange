import { raw, Router, type Request, type RequestHandler } from 'express';
import type { Contexte } from '../../contexte';
import { TYPES_IMAGE } from '../../lib/images';
import { lireInfosRequete } from '../../lib/requete';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import {
  corpsDecision,
  corpsDemandeIdentite,
  parametresFace,
  parametresImage,
  parametresVerification,
  requeteVerifications,
} from './identite.schema';

export function creerRouteurIdentite({ identite, configuration }: Contexte, { client }: Gardes): Router {
  // La limite est un paramètre : elle est relue à chaque envoi, après l'authentification.
  const lireImage: RequestHandler = async (req, res, next) => {
    const limite = (await configuration.lire('fichiers.tailleMaxKycMo')) * 1024 * 1024;
    raw({ type: [...TYPES_IMAGE], limit: limite })(req, res, next);
  };
  const routeur = Router();
  routeur.get('/', client, async (req, res) => {
    res.json(await identite.lire(sessionDe(req).titulaire.id));
  });
  routeur.post('/images/:face', client, lireImage, async (req, res) => {
    const { face } = parametresFace.parse(req.params);
    res.status(201).json(await identite.envoyerImage(sessionDe(req).titulaire.id, face, req.body));
  });
  routeur.post('/demandes', client, async (req, res) => {
    const demande = corpsDemandeIdentite.parse(req.body);
    res.status(201).json(await identite.demander(sessionDe(req).titulaire.id, demande, lireInfosRequete(req)));
  });
  return routeur;
}

export function creerRouteurVerifications({ examenIdentite }: Contexte, { permission }: Gardes): Router {
  const voir = permission('kyc.voir', 'lecture');
  const decider = permission('kyc.decider', 'complet');
  const auteur = (req: Request) => ({ idMembre: sessionDe(req).titulaire.id, infos: lireInfosRequete(req) });
  const routeur = Router();
  routeur.get('/', voir, async (req, res) => {
    res.json(await examenIdentite.lister(requeteVerifications.parse(req.query)));
  });
  routeur.get('/resume', voir, async (_req, res) => {
    res.json(await examenIdentite.resumer());
  });
  routeur.get('/:idVerificationIdentite', voir, async (req, res) => {
    res.json(await examenIdentite.lire(parametresVerification.parse(req.params).idVerificationIdentite));
  });
  routeur.get('/:idVerificationIdentite/images/:face', voir, async (req, res) => {
    const { idVerificationIdentite, face } = parametresImage.parse(req.params);
    const { contenu, typeMime } = await examenIdentite.lireImage(idVerificationIdentite, face, auteur(req));
    res.type(typeMime).send(contenu);
  });
  routeur.post('/:idVerificationIdentite/decision', decider, async (req, res) => {
    const { idVerificationIdentite } = parametresVerification.parse(req.params);
    res.json(await examenIdentite.decider(idVerificationIdentite, corpsDecision.parse(req.body), auteur(req)));
  });
  return routeur;
}

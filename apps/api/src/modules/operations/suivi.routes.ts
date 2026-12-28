import { Router, type Request } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { autorisationsDe, type Gardes } from '../../middlewares/authentification';
import { lectureImage } from '../../middlewares/images';
import { parametresOperation } from './operations.schema';
import type { Auteur } from './operations.service';
import {
  corpsControles,
  corpsDiffusion,
  corpsPrecision,
  corpsPriseEnCharge,
  corpsRejet,
  corpsValidationOrdre,
  requeteEnvois,
  requeteOrdres,
  requeteResume,
  requeteRetraits,
} from './suivi.schema';

const referenceDe = (req: Request) => parametresOperation.parse(req.params).reference;
const auteurDe = (req: Request): Auteur => ({
  idMembre: autorisationsDe(req).idMembre,
  infos: lireInfosRequete(req),
});

export function creerRouteurOrdres(contexte: Contexte, { permission }: Gardes): Router {
  const { suiviOperations, traitementOrdres, permissions } = contexte;
  const voir = permission('ordres.voir', 'lecture');
  const valider = permission('ordres.valider', 'complet');
  const lire = (req: Request) =>
    suiviOperations.lireOrdre(
      referenceDe(req),
      permissions.accorde(autorisationsDe(req), 'ordres.valider', 'complet'),
    );
  const routeur = Router();

  routeur.get('/', voir, async (req, res) => {
    res.json(await suiviOperations.listerOrdres(requeteOrdres.parse(req.query), autorisationsDe(req).idMembre));
  });
  routeur.get('/resume', voir, async (req, res) => {
    const { debutJour } = requeteResume.parse(req.query);
    res.json(await suiviOperations.resumerOrdres(autorisationsDe(req).idMembre, debutJour));
  });
  routeur.get('/:reference', voir, async (req, res) => {
    res.json(await lire(req));
  });
  routeur.get('/:reference/preuve', valider, async (req, res) => {
    const { contenu, typeMime } = await traitementOrdres.lirePreuve(referenceDe(req), auteurDe(req));
    res.type(typeMime).send(contenu);
  });
  routeur.post('/:reference/preuve', valider, lectureImage(contexte), async (req, res) => {
    await traitementOrdres.joindrePreuve(referenceDe(req), req.body, auteurDe(req));
    res.json(await lire(req));
  });

  const agir = (chemin: string, traiter: (req: Request) => Promise<void>) => {
    routeur.post(`/:reference${chemin}`, valider, async (req, res) => {
      await traiter(req);
      res.json(await lire(req));
    });
  };
  agir('/prise-en-charge', (req) =>
    traitementOrdres.prendreEnCharge(referenceDe(req), corpsPriseEnCharge.parse(req.body).reprendre, auteurDe(req)),
  );
  agir('/controles', (req) =>
    traitementOrdres.cocher(referenceDe(req), corpsControles.parse(req.body).controles, auteurDe(req)),
  );
  agir('/precision', (req) =>
    traitementOrdres.demanderPrecision(referenceDe(req), corpsPrecision.parse(req.body).message, auteurDe(req)),
  );
  agir('/rejet', (req) => traitementOrdres.rejeter(referenceDe(req), corpsRejet.parse(req.body), auteurDe(req)));
  agir('/validation', (req) =>
    traitementOrdres.valider(referenceDe(req), corpsValidationOrdre.parse(req.body), auteurDe(req)),
  );
  return routeur;
}

export function creerRouteurRetraits(contexte: Contexte, { permission }: Gardes): Router {
  const { suiviOperations, validationRetraits } = contexte;
  const voir = permission('retraits.voir', 'lecture');
  const routeur = Router();

  routeur.get('/', voir, async (req, res) => {
    res.json(await suiviOperations.listerRetraits(requeteRetraits.parse(req.query)));
  });
  routeur.get('/resume', voir, async (_req, res) => {
    res.json(await suiviOperations.resumerRetraits());
  });
  routeur.get('/:reference', voir, async (req, res) => {
    res.json(await suiviOperations.lireRetrait(referenceDe(req)));
  });
  // Le niveau exigé dépend de l'avancement du retrait : le service vérifie la permission.
  routeur.post('/:reference/validation', voir, async (req, res) => {
    await validationRetraits.valider(referenceDe(req), autorisationsDe(req), auteurDe(req));
    res.json(await suiviOperations.lireRetrait(referenceDe(req)));
  });
  routeur.post('/:reference/rejet', voir, async (req, res) => {
    const rejet = corpsRejet.parse(req.body);
    await validationRetraits.rejeter(referenceDe(req), rejet, autorisationsDe(req), auteurDe(req));
    res.json(await suiviOperations.lireRetrait(referenceDe(req)));
  });
  routeur.post('/:reference/diffusion', permission('retraits.validerNiveau2', 'complet'), async (req, res) => {
    await validationRetraits.confirmerEnvoi(referenceDe(req), corpsDiffusion.parse(req.body).txid, auteurDe(req));
    res.json(await suiviOperations.lireRetrait(referenceDe(req)));
  });
  return routeur;
}

export function creerRouteurEnvois(contexte: Contexte, { permission }: Gardes): Router {
  const { suiviOperations, controleEnvois } = contexte;
  const voir = permission('envois.voir', 'lecture');
  const controler = permission('envois.controler', 'complet');
  const routeur = Router();

  routeur.get('/', voir, async (req, res) => {
    res.json(await suiviOperations.listerEnvois(requeteEnvois.parse(req.query)));
  });
  routeur.get('/resume', voir, async (req, res) => {
    res.json(await suiviOperations.resumerEnvois(requeteResume.parse(req.query).debutJour));
  });
  routeur.get('/:reference', voir, async (req, res) => {
    res.json(await suiviOperations.lireEnvoi(referenceDe(req)));
  });
  routeur.post('/:reference/deblocage', controler, async (req, res) => {
    await controleEnvois.debloquer(referenceDe(req), auteurDe(req));
    res.json(await suiviOperations.lireEnvoi(referenceDe(req)));
  });
  routeur.post('/:reference/refus', controler, async (req, res) => {
    await controleEnvois.refuser(referenceDe(req), corpsRejet.parse(req.body), auteurDe(req));
    res.json(await suiviOperations.lireEnvoi(referenceDe(req)));
  });
  return routeur;
}

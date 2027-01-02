import { Router, type Request, type RequestHandler } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { autorisationsDe, type Gardes } from '../../middlewares/authentification';
import { lectureImage } from '../../middlewares/images';
import {
  corpsAjustement,
  corpsControlesLitige,
  corpsExecution,
  corpsLitige,
  corpsMessageLitige,
  corpsPriseEnChargeLitige,
  corpsRattachement,
  corpsRefusRemboursement,
  corpsRemboursement,
  parametresAjustement,
  parametresLitige,
  parametresPieceLitige,
  requeteAjustements,
  requeteLitiges,
  requetePieceLitige,
  requeteResumeLitiges,
} from './litiges.schema';
import type { Auteur } from './litiges.service';

const auteurDe = (req: Request): Auteur => ({
  idMembre: autorisationsDe(req).idMembre,
  infos: lireInfosRequete(req),
});

export function creerRouteurLitiges(contexte: Contexte, { permission }: Gardes): Router {
  const { litiges, lectureLitiges, remboursements, permissions } = contexte;
  const voir = permission('litiges.voir', 'lecture');
  const traiter = permission('litiges.traiter', 'complet');
  const payer = permission('remboursements.valider', 'complet');
  const referenceDe = (req: Request) => parametresLitige.parse(req.params).reference;
  const lire = (req: Request, reference = referenceDe(req)) =>
    lectureLitiges.lire(reference, permissions.accorde(autorisationsDe(req), 'remboursements.valider', 'complet'));
  const routeur = Router();

  routeur.get('/', voir, async (req, res) => {
    res.json(await lectureLitiges.lister(requeteLitiges.parse(req.query), autorisationsDe(req).idMembre));
  });
  routeur.get('/resume', voir, async (req, res) => {
    const { debutMois } = requeteResumeLitiges.parse(req.query);
    res.json(await lectureLitiges.resumer(autorisationsDe(req).idMembre, new Date(debutMois)));
  });
  routeur.post('/', traiter, async (req, res) => {
    const reference = await litiges.ouvrir(corpsLitige.parse(req.body), auteurDe(req));
    res.status(201).json(await lire(req, reference));
  });
  routeur.get('/:reference', voir, async (req, res) => {
    res.json(await lire(req));
  });
  routeur.get('/:reference/pieces/:idPieceLitige', voir, async (req, res) => {
    const { reference, idPieceLitige } = parametresPieceLitige.parse(req.params);
    const { contenu, typeMime } = await litiges.lirePiece(reference, idPieceLitige, auteurDe(req));
    res.type(typeMime).send(contenu);
  });

  const agir = (
    chemin: string,
    gardes: RequestHandler[],
    action: (req: Request, reference: string) => Promise<void>,
  ) => {
    routeur.post(`/:reference${chemin}`, ...gardes, async (req, res) => {
      await action(req, referenceDe(req));
      res.json(await lire(req));
    });
  };
  agir('/prise-en-charge', [traiter], (req, reference) =>
    litiges.prendreEnCharge(reference, corpsPriseEnChargeLitige.parse(req.body).reprendre, auteurDe(req)),
  );
  agir('/rattachement', [traiter], (req, reference) =>
    litiges.rattacher(reference, corpsRattachement.parse(req.body), auteurDe(req)),
  );
  agir('/controles', [traiter], (req, reference) =>
    litiges.cocher(reference, corpsControlesLitige.parse(req.body).controles, auteurDe(req)),
  );
  agir('/pieces', [traiter, lectureImage(contexte)], (req, reference) =>
    litiges.joindre(reference, req.body, requetePieceLitige.parse(req.query).description, auteurDe(req)),
  );
  agir('/precision', [traiter], (req, reference) =>
    litiges.demanderPrecision(reference, corpsMessageLitige.parse(req.body).message, auteurDe(req)),
  );
  agir('/reprise', [traiter], (req, reference) => litiges.reprendreAnalyse(reference, auteurDe(req)));
  agir('/refus', [traiter], (req, reference) =>
    litiges.conclure(reference, 'refuse', corpsMessageLitige.parse(req.body).message, auteurDe(req)),
  );
  agir('/cloture', [traiter], (req, reference) =>
    litiges.conclure(reference, 'clos', corpsMessageLitige.parse(req.body).message, auteurDe(req)),
  );
  agir('/remboursement', [traiter], (req, reference) =>
    remboursements.proposer(reference, corpsRemboursement.parse(req.body), auteurDe(req)),
  );
  agir('/remboursement/validation', [payer], (req, reference) => remboursements.valider(reference, auteurDe(req)));
  agir('/remboursement/refus', [payer], (req, reference) =>
    remboursements.refuser(reference, corpsRefusRemboursement.parse(req.body).motif, auteurDe(req)),
  );
  agir('/remboursement/execution', [payer], (req, reference) =>
    remboursements.executer(reference, corpsExecution.parse(req.body), auteurDe(req)),
  );
  return routeur;
}

export function creerRouteurAjustements({ ajustements }: Contexte, { permission }: Gardes): Router {
  const demander = permission('clients.ajusterSolde', 'complet');
  const approuver = permission('clients.approuverAjustement', 'complet');
  const voir = permission('clients.voir', 'lecture');
  const idDe = (req: Request) => parametresAjustement.parse(req.params).idAjustementSolde;
  const routeur = Router();
  routeur.get('/', voir, async (req, res) => {
    res.json(await ajustements.lister(requeteAjustements.parse(req.query)));
  });
  routeur.post('/', demander, async (req, res) => {
    res.status(201).json(await ajustements.demander(corpsAjustement.parse(req.body), auteurDe(req)));
  });
  routeur.post('/:idAjustementSolde/approbation', approuver, async (req, res) => {
    res.json(await ajustements.approuver(idDe(req), auteurDe(req)));
  });
  routeur.post('/:idAjustementSolde/refus', approuver, async (req, res) => {
    res.json(await ajustements.refuser(idDe(req), corpsRefusRemboursement.parse(req.body).motif, auteurDe(req)));
  });
  return routeur;
}

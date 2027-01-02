import { raw, Router, type Request } from 'express';
import type { Contexte } from '../../contexte';
import { ErreurMetier } from '../../lib/erreurs';
import { lireInfosRequete } from '../../lib/requete';
import { autorisationsDe, type Gardes } from '../../middlewares/authentification';
import type { Auteur } from '../litiges/litiges.service';
import {
  corpsExplication,
  corpsLitigeReleve,
  parametresLigne,
  parametresReleve,
  requeteImportVerifiee,
  requeteLignes,
  requeteReleves,
} from './rapprochement.schema';

const auteurDe = (req: Request): Auteur => ({
  idMembre: autorisationsDe(req).idMembre,
  infos: lireInfosRequete(req),
});
const idDe = (req: Request) => parametresReleve.parse(req.params).idReleve;

export function creerRouteurRapprochements(
  { rapprochement, lectureReleves }: Contexte,
  { permission }: Gardes,
): Router {
  const finance = permission('finance.rapprochement', 'complet');
  const routeur = Router();

  routeur.get('/', finance, async (req, res) => {
    res.json(await lectureReleves.lister(requeteReleves.parse(req.query)));
  });
  routeur.get('/resume', finance, async (_req, res) => {
    res.json(await lectureReleves.resumer());
  });
  routeur.post('/', finance, raw({ type: 'text/csv', limit: '5mb' }), async (req, res) => {
    const demande = requeteImportVerifiee.parse(req.query);
    if (!Buffer.isBuffer(req.body)) {
      throw new ErreurMetier(422, 'RELEVE_ILLISIBLE', 'Envoyez le relevé au format CSV.');
    }
    const idReleve = await rapprochement.importer(demande, req.body, auteurDe(req));
    res.status(201).json(await lectureReleves.lire(idReleve));
  });
  routeur.get('/:idReleve', finance, async (req, res) => {
    res.json(await lectureReleves.lire(idDe(req)));
  });
  routeur.get('/:idReleve/lignes', finance, async (req, res) => {
    res.json(await lectureReleves.listerLignes(idDe(req), requeteLignes.parse(req.query)));
  });
  routeur.get('/:idReleve/export', finance, async (req, res) => {
    const { nom, contenu } = await lectureReleves.exporter(idDe(req));
    res.attachment(nom).type('text/csv').send(contenu);
  });
  routeur.post('/:idReleve/comparaison', finance, async (req, res) => {
    await rapprochement.relancer(idDe(req));
    res.json(await lectureReleves.lire(idDe(req)));
  });
  routeur.post('/:idReleve/cloture', finance, async (req, res) => {
    await rapprochement.cloturer(idDe(req), auteurDe(req));
    res.json(await lectureReleves.lire(idDe(req)));
  });
  routeur.post('/:idReleve/lignes/:idLigneReleve/explication', finance, async (req, res) => {
    const { idReleve, idLigneReleve } = parametresLigne.parse(req.params);
    const { commentaire } = corpsExplication.parse(req.body);
    await rapprochement.expliquer(idReleve, idLigneReleve, commentaire, auteurDe(req));
    res.json(await lectureReleves.lire(idReleve));
  });
  routeur.post('/:idReleve/lignes/:idLigneReleve/litige', finance, async (req, res) => {
    const { idReleve, idLigneReleve } = parametresLigne.parse(req.params);
    await rapprochement.ouvrirLitige(idReleve, idLigneReleve, corpsLitigeReleve.parse(req.body), auteurDe(req));
    res.status(201).json(await lectureReleves.lire(idReleve));
  });
  return routeur;
}

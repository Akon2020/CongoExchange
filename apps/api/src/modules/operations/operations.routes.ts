import { Router, type Request, type RequestHandler } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import { lectureImage } from '../../middlewares/images';
import { requeteCotation } from './cotations.schema';
import {
  corpsAchat,
  corpsCodeRetrait,
  corpsConversion,
  corpsDestinataire,
  corpsEnvoi,
  corpsPaiement,
  corpsRetrait,
  corpsVente,
  enteteIdempotence,
} from './creation.schema';
import { parametresOperation, requeteOperations } from './operations.schema';
import type { Demandeur } from './operations.service';

const idClient = (req: Request) => sessionDe(req).titulaire.id;
const referenceDe = (req: Request) => parametresOperation.parse(req.params).reference;

function lireDemandeur(req: Request): Demandeur {
  const { 'Idempotency-Key': cle } = enteteIdempotence.parse({ 'Idempotency-Key': req.get('Idempotency-Key') });
  return { idUtilisateur: idClient(req), cle, infos: lireInfosRequete(req) };
}

export function creerRouteurOperations(contexte: Contexte, { client }: Gardes, limite: RequestHandler): Router {
  const { achatsVentes, echanges, retraits, operations, lectureOperations } = contexte;
  const lireImage = lectureImage(contexte);
  const routeur = Router();

  /** Une création renvoie toujours l'opération complète, y compris quand la même clé est présentée à nouveau. */
  const creer = (chemin: string, traiter: (req: Request) => Promise<string>) => {
    routeur.post(chemin, client, async (req, res) => {
      const reference = await traiter(req);
      res.status(201).json(await lectureOperations.lire(idClient(req), reference));
    });
  };
  const agir = (chemin: string, gardes: RequestHandler[], traiter: (req: Request) => Promise<void>) => {
    routeur.post(`/:reference${chemin}`, ...gardes, async (req, res) => {
      await traiter(req);
      res.json(await lectureOperations.lire(idClient(req), referenceDe(req)));
    });
  };

  routeur.get('/', client, async (req, res) => {
    res.json(await lectureOperations.lister(idClient(req), requeteOperations.parse(req.query)));
  });
  creer('/achats', (req) => achatsVentes.acheter(lireDemandeur(req), corpsAchat.parse(req.body)));
  creer('/ventes', (req) => achatsVentes.vendre(lireDemandeur(req), corpsVente.parse(req.body)));
  creer('/conversions', (req) => echanges.convertir(lireDemandeur(req), corpsConversion.parse(req.body)));
  creer('/envois', (req) => echanges.envoyer(lireDemandeur(req), corpsEnvoi.parse(req.body)));
  creer('/retraits', (req) => retraits.demander(lireDemandeur(req), corpsRetrait.parse(req.body)));

  routeur.get('/destinataires', client, async (req, res) => {
    res.json({ donnees: await echanges.listerDestinataires(idClient(req)) });
  });
  // Limitée comme une connexion : elle dit si une adresse email a un compte.
  routeur.post('/destinataires', limite, client, async (req, res) => {
    const { email } = corpsDestinataire.parse(req.body);
    res.json(await echanges.chercherDestinataire(idClient(req), email));
  });

  routeur.get('/:reference', client, async (req, res) => {
    res.json(await lectureOperations.lire(idClient(req), referenceDe(req)));
  });
  agir('/paiement', [client], (req) =>
    achatsVentes.declarer(idClient(req), referenceDe(req), corpsPaiement.parse(req.body)),
  );
  agir('/preuve', [client, lireImage], (req) =>
    achatsVentes.joindrePreuve(idClient(req), referenceDe(req), req.body),
  );
  agir('/annulation', [client], (req) => operations.annulerParClient(idClient(req), referenceDe(req)));
  agir('/confirmation', [limite, client], (req) =>
    retraits.confirmer(idClient(req), referenceDe(req), corpsCodeRetrait.parse(req.body).code),
  );
  routeur.post('/:reference/code', limite, client, async (req, res) => {
    res.json(await retraits.renvoyerCode(idClient(req), referenceDe(req)));
  });
  return routeur;
}

export function creerRouteurCotations({ cotations }: Contexte, { client }: Gardes): Router {
  const routeur = Router();
  routeur.get('/', client, async (req, res) => {
    res.json(await cotations.coterPour(idClient(req), requeteCotation.parse(req.query)));
  });
  return routeur;
}

import { Router, type Request, type RequestHandler } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import {
  corpsCodeNumero,
  corpsCompteMobileMoney,
  parametresCompteMobileMoney,
} from './comptesMobileMoney.schema';

export function creerRouteurComptesMobileMoney(
  { comptesMobileMoney }: Contexte,
  { client }: Gardes,
  limite: RequestHandler,
): Router {
  const idClient = (req: Request) => sessionDe(req).titulaire.id;
  const cible = (req: Request) => parametresCompteMobileMoney.parse(req.params).idCompteMobileMoney;
  const routeur = Router();
  routeur.get('/', client, async (req, res) => {
    res.json({ donnees: await comptesMobileMoney.lister(idClient(req)) });
  });
  routeur.post('/codes', limite, client, async (req, res) => {
    res.json(await comptesMobileMoney.demanderCode(idClient(req), corpsCodeNumero.parse(req.body)));
  });
  routeur.post('/', limite, client, async (req, res) => {
    const saisie = corpsCompteMobileMoney.parse(req.body);
    res.status(201).json({ donnees: await comptesMobileMoney.ajouter(idClient(req), saisie, lireInfosRequete(req)) });
  });
  routeur.post('/:idCompteMobileMoney/par-defaut', client, async (req, res) => {
    res.json({ donnees: await comptesMobileMoney.choisirParDefaut(idClient(req), cible(req)) });
  });
  routeur.delete('/:idCompteMobileMoney', client, async (req, res) => {
    res.json({ donnees: await comptesMobileMoney.retirer(idClient(req), cible(req), lireInfosRequete(req)) });
  });
  return routeur;
}

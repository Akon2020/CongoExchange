import { Router, type Request } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import { lectureImage } from '../../middlewares/images';
import {
  corpsMessage,
  corpsPriseEnChargeTicket,
  corpsReponse,
  corpsTicket,
  parametresPiece,
  parametresTicket,
  requeteSupport,
  requeteTickets,
} from './support.schema';

const idTitulaire = (req: Request) => sessionDe(req).titulaire.id;
const referenceDe = (req: Request) => parametresTicket.parse(req.params).reference;

export function creerRouteurTickets(contexte: Contexte, { client }: Gardes): Router {
  const { tickets } = contexte;
  const routeur = Router();
  routeur.get('/', client, async (req, res) => {
    res.json(await tickets.lister(idTitulaire(req), requeteTickets.parse(req.query)));
  });
  routeur.post('/', client, async (req, res) => {
    const demande = corpsTicket.parse(req.body);
    res.status(201).json(await tickets.ouvrir(idTitulaire(req), demande, lireInfosRequete(req)));
  });
  routeur.post('/pieces', client, lectureImage(contexte), async (req, res) => {
    res.status(201).json(await tickets.envoyerPiece({ idUtilisateur: idTitulaire(req) }, req.body));
  });
  routeur.get('/:reference', client, async (req, res) => {
    res.json(await tickets.lire(idTitulaire(req), referenceDe(req)));
  });
  routeur.post('/:reference/messages', client, async (req, res) => {
    const reference = referenceDe(req);
    res.status(201).json(await tickets.repondre(idTitulaire(req), reference, corpsMessage.parse(req.body)));
  });
  routeur.get('/:reference/pieces/:idPieceJointe', client, async (req, res) => {
    const { reference, idPieceJointe } = parametresPiece.parse(req.params);
    const { contenu, typeMime } = await tickets.lirePiece(idTitulaire(req), reference, idPieceJointe);
    res.type(typeMime).send(contenu);
  });
  return routeur;
}

export function creerRouteurSupport(contexte: Contexte, { permission }: Gardes): Router {
  const { support, tickets } = contexte;
  const voir = permission('support.voir', 'lecture');
  const repondre = permission('support.repondre', 'complet');
  const auteurDe = (req: Request) => ({ idMembre: idTitulaire(req), infos: lireInfosRequete(req) });
  const routeur = Router();

  routeur.get('/reponses-types', repondre, async (_req, res) => {
    res.json(await support.listerReponsesTypes());
  });
  routeur.post('/pieces', repondre, lectureImage(contexte), async (req, res) => {
    res.status(201).json(await tickets.envoyerPiece({ idMembre: idTitulaire(req) }, req.body));
  });
  routeur.get('/resume', voir, async (req, res) => {
    res.json(await support.resumer(idTitulaire(req)));
  });
  routeur.get('/tickets', voir, async (req, res) => {
    res.json(await support.lister(requeteSupport.parse(req.query), idTitulaire(req)));
  });
  routeur.get('/tickets/:reference', voir, async (req, res) => {
    res.json(await support.lire(referenceDe(req)));
  });
  routeur.get('/tickets/:reference/pieces/:idPieceJointe', voir, async (req, res) => {
    const { reference, idPieceJointe } = parametresPiece.parse(req.params);
    const { contenu, typeMime } = await support.lirePiece(reference, idPieceJointe, auteurDe(req));
    res.type(typeMime).send(contenu);
  });

  const agir = (chemin: string, traiter: (req: Request) => Promise<void>) => {
    routeur.post(`/tickets/:reference${chemin}`, repondre, async (req, res) => {
      await traiter(req);
      res.json(await support.lire(referenceDe(req)));
    });
  };
  agir('/prise-en-charge', (req) =>
    support.prendreEnCharge(referenceDe(req), corpsPriseEnChargeTicket.parse(req.body).reprendre, auteurDe(req)),
  );
  agir('/messages', (req) => support.repondre(referenceDe(req), corpsReponse.parse(req.body), auteurDe(req)));
  agir('/resolution', (req) => support.resoudre(referenceDe(req), auteurDe(req)));
  return routeur;
}

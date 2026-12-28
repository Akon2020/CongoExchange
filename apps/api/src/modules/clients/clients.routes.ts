import { Router, type Request } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import { requeteOperations } from '../operations/operations.schema';
import { corpsNote, corpsSuspension, parametresClient, requeteClients, requetePage } from './clients.schema';

export function creerRouteurClients({ clients, lectureOperations }: Contexte, { permission }: Gardes): Router {
  const voir = permission('clients.voir', 'lecture');
  const annoter = permission('clients.voir', 'complet');
  const suspendre = permission('clients.suspendre', 'complet');
  const auteur = (req: Request) => ({ idMembre: sessionDe(req).titulaire.id, infos: lireInfosRequete(req) });
  const cible = (req: Request) => parametresClient.parse(req.params).idUtilisateur;
  const routeur = Router();

  routeur.get('/', voir, async (req, res) => {
    res.json(await clients.lister(requeteClients.parse(req.query)));
  });
  routeur.get('/:idUtilisateur', voir, async (req, res) => {
    res.json(await clients.lire(cible(req)));
  });
  routeur.get('/:idUtilisateur/operations', voir, async (req, res) => {
    const filtres = requeteOperations.parse(req.query);
    await clients.exiger(cible(req));
    res.json(await lectureOperations.lister(cible(req), filtres));
  });
  routeur.get('/:idUtilisateur/connexions', voir, async (req, res) => {
    res.json(await clients.listerConnexions(cible(req), requetePage.parse(req.query)));
  });
  routeur.get('/:idUtilisateur/notes', voir, async (req, res) => {
    res.json(await clients.listerNotes(cible(req), requetePage.parse(req.query)));
  });
  routeur.post('/:idUtilisateur/notes', annoter, async (req, res) => {
    await clients.ajouterNote(cible(req), corpsNote.parse(req.body).contenu, auteur(req));
    res.status(204).end();
  });
  for (const [chemin, statut] of [
    ['suspension', 'suspendu'],
    ['reactivation', 'actif'],
  ] as const) {
    routeur.post(`/:idUtilisateur/${chemin}`, suspendre, async (req, res) => {
      await clients.changerStatut(cible(req), statut, corpsSuspension.parse(req.body).motif, auteur(req));
      res.status(204).end();
    });
  }
  return routeur;
}

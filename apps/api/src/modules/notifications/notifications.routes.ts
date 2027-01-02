import { Router } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import {
  corpsLecture,
  corpsPreference,
  corpsTelephone,
  parametresFile,
  requeteNotifications,
} from './notifications.schema';

export function creerRouteurNotifications({ notifications }: Contexte, { client }: Gardes): Router {
  const routeur = Router();
  routeur.get('/', client, async (req, res) => {
    res.json(await notifications.lister(sessionDe(req).titulaire.id, requeteNotifications.parse(req.query)));
  });
  routeur.get('/non-lues', client, async (req, res) => {
    res.json({ nonLues: await notifications.compterNonLues(sessionDe(req).titulaire.id) });
  });
  routeur.post('/lecture', client, async (req, res) => {
    const { idNotifications } = corpsLecture.parse(req.body);
    res.json({ nonLues: await notifications.marquerLues(sessionDe(req).titulaire.id, idNotifications) });
  });
  routeur.get('/preferences', client, async (req, res) => {
    res.json(await notifications.lirePreferences(sessionDe(req).titulaire.id));
  });
  routeur.patch('/preferences', client, async (req, res) => {
    res.json(await notifications.modifierPreference(sessionDe(req).titulaire.id, corpsPreference.parse(req.body)));
  });
  routeur.put('/telephone', client, async (req, res) => {
    await notifications.relierTelephone(sessionDe(req).idSession, corpsTelephone.parse(req.body).jeton);
    res.status(204).end();
  });
  routeur.delete('/telephone', client, async (req, res) => {
    await notifications.relierTelephone(sessionDe(req).idSession, null);
    res.status(204).end();
  });
  return routeur;
}

/** Files d'envoi, vues et relancées par l'équipe technique. */
export function creerRouteurFiles({ messagerie, audit, sequelize }: Contexte, { permission }: Gardes): Router {
  const routeur = Router();
  routeur.get('/', permission('supervision.voir', 'lecture'), async (_req, res) => {
    res.json({ donnees: await messagerie.compterFiles() });
  });
  routeur.post('/:canal/relance', permission('supervision.gerer', 'complet'), async (req, res) => {
    const { canal } = parametresFile.parse(req.params);
    const nombre = await messagerie.relancerEchecs(canal);
    await sequelize.transaction((transaction) =>
      audit.enregistrer(
        {
          acteur: { type: 'membre', id: sessionDe(req).titulaire.id },
          action: 'supervision.messagesRelances',
          entite: 'envoisMessages',
          apres: { canal, nombre },
          infos: lireInfosRequete(req),
        },
        transaction,
      ),
    );
    res.json({ nombre });
  });
  return routeur;
}

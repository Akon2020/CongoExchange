import { Router, type Request, type RequestHandler } from 'express';
import type { Contexte } from '../../contexte';
import { lireInfosRequete } from '../../lib/requete';
import { autorisationsDe, type Gardes } from '../../middlewares/authentification';
import {
  corpsModele,
  corpsRefus,
  parametresAdresse,
  parametresModele,
  parametresModification,
  requeteModifications,
} from './configuration.schema';
import { corpsDemande } from './demandes.schema';

/** Écrans de configuration du back-office. */
export function creerRouteurGestion(
  { consultation, modifications, modelesMessages, permissions }: Contexte,
  { permission }: Gardes,
  limite: RequestHandler,
): Router {
  const voir = permission('configuration.voir', 'lecture');
  const approuver = permission('configuration.approuver', 'complet');
  const modeles = permission('croissance.modeles', 'complet');
  const voitMoyensPaiement = (req: Request) =>
    permissions.accorde(autorisationsDe(req), 'finance.reserves', 'lecture');
  const idModification = (req: Request) => parametresModification.parse(req.params).idModification;
  const routeur = Router();

  routeur.get('/parametres', voir, async (_req, res) => {
    res.json({ donnees: await consultation.listerParametres() });
  });
  routeur.get('/devises', voir, async (_req, res) => {
    res.json({ donnees: await consultation.listerDevises() });
  });
  routeur.get('/pays', voir, async (req, res) => {
    res.json({ donnees: await consultation.listerPays(voitMoyensPaiement(req)) });
  });
  routeur.get('/operateurs', voir, async (_req, res) => {
    res.json({ donnees: await consultation.listerOperateurs() });
  });
  routeur.get('/cryptos', voir, async (req, res) => {
    res.json({ donnees: await consultation.listerCryptos(voitMoyensPaiement(req)) });
  });
  routeur.get('/reseaux', voir, async (_req, res) => {
    res.json({ donnees: await consultation.listerReseaux() });
  });
  routeur.get('/niveaux-verification', voir, async (_req, res) => {
    res.json({ donnees: await consultation.listerNiveaux() });
  });
  routeur.post(
    '/adresses-reserve/:idAdresseReserve/verification',
    permission('finance.moyensPaiement', 'complet'),
    async (req, res) => {
      const { idAdresseReserve } = parametresAdresse.parse(req.params);
      await modifications.attesterAdresse(idAdresseReserve, autorisationsDe(req).idMembre, lireInfosRequete(req));
      res.status(204).end();
    },
  );

  routeur.get('/modifications', voir, async (req, res) => {
    res.json(await modifications.lister(requeteModifications.parse(req.query), voitMoyensPaiement(req)));
  });
  // La permission dépend du réglage : le service la vérifie pour chaque élément de la demande.
  routeur.post('/modifications', voir, async (req, res) => {
    const demande = corpsDemande.parse(req.body);
    res.status(201).json(await modifications.demander(demande, autorisationsDe(req), lireInfosRequete(req)));
  });
  routeur.post('/modifications/:idModification/approbation', approuver, async (req, res) => {
    res.json(await modifications.approuver(idModification(req), autorisationsDe(req), lireInfosRequete(req)));
  });
  routeur.post('/modifications/:idModification/refus', approuver, async (req, res) => {
    const { motif } = corpsRefus.parse(req.body);
    res.json(await modifications.refuser(idModification(req), motif, autorisationsDe(req), lireInfosRequete(req)));
  });
  routeur.post('/modifications/:idModification/annulation', voir, async (req, res) => {
    res.json(await modifications.annuler(idModification(req), autorisationsDe(req), lireInfosRequete(req)));
  });
  routeur.post('/modifications/:idModification/restauration', voir, async (req, res) => {
    const { motif } = corpsRefus.parse(req.body);
    const resultat = await modifications.restaurer(
      idModification(req),
      motif,
      autorisationsDe(req),
      lireInfosRequete(req),
    );
    res.status(201).json(resultat);
  });

  routeur.get('/modeles-messages', voir, async (_req, res) => {
    res.json({ donnees: await modelesMessages.lister() });
  });
  routeur.put('/modeles-messages/:idModeleMessage', modeles, async (req, res) => {
    const { idModeleMessage } = parametresModele.parse(req.params);
    const texte = corpsModele.parse(req.body);
    const { idMembre } = autorisationsDe(req);
    res.json(await modelesMessages.modifier(idModeleMessage, texte, idMembre, lireInfosRequete(req)));
  });
  routeur.post('/modeles-messages/:idModeleMessage/essai', limite, modeles, async (req, res) => {
    const { idModeleMessage } = parametresModele.parse(req.params);
    const texte = corpsModele.parse(req.body);
    const emailEnvoye = await modelesMessages.essayer(idModeleMessage, texte, autorisationsDe(req).idMembre);
    res.json({ emailEnvoye });
  });
  return routeur;
}

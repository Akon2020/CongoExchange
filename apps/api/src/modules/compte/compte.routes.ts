import { Router, type Request, type RequestHandler, type Response } from 'express';
import type { Contexte } from '../../contexte';
import { Pays, Utilisateur } from '../../db/models';
import { masquerEmail } from '../../lib/masquage';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import { corpsPreferences, corpsReglagesSecurite } from './compte.schema';
import { creerControleurSecurite } from './securite.controller';

export function creerRouteurCompte(contexte: Contexte, { client }: Gardes, limite: RequestHandler): Router {
  const { securite, configuration, portefeuille } = contexte;
  const controleur = creerControleurSecurite(contexte);
  const routeur = Router();

  const lireSecurite = async (req: Request, res: Response) => {
    const session = sessionDe(req);
    const { exigeCodeNouvelAppareil, autoriseMultiAppareils } = await Utilisateur.findByPk(
      session.titulaire.id,
      { rejectOnEmpty: true },
    );
    res.json({
      ...(await securite.lire(session)),
      exigeCodeNouvelAppareil,
      autoriseMultiAppareils,
      minutesInactivite: await configuration.lire('sessions.inactiviteClientMinutes'),
    });
  };

  const lireCompte = async (req: Request, res: Response) => {
    const utilisateur = await Utilisateur.findByPk(sessionDe(req).titulaire.id, { rejectOnEmpty: true });
    const pays = await Pays.findByPk(utilisateur.idPays, { rejectOnEmpty: true });
    const { prenom, nom, email, telephone, niveauVerification, codeParrainage, dateInscription } = utilisateur;
    const { langue, codeDeviseAffichage, theme } = utilisateur;
    res.json({
      prenom,
      nom,
      email,
      emailMasque: masquerEmail(email),
      telephone,
      pays: { codeIso2: pays.codeIso2, nom: pays.nom },
      niveauVerification,
      codeParrainage,
      langue,
      codeDeviseAffichage,
      theme,
      dateInscription,
    });
  };

  routeur.get('/', client, lireCompte);
  routeur.patch('/preferences', client, async (req, res) => {
    const valeurs = corpsPreferences.parse(req.body);
    if (valeurs.codeDeviseAffichage) await portefeuille.verifierDevise(valeurs.codeDeviseAffichage);
    await Utilisateur.update(valeurs, { where: { idUtilisateur: sessionDe(req).titulaire.id } });
    await lireCompte(req, res);
  });
  routeur.get('/securite', client, lireSecurite);
  routeur.patch('/securite', client, async (req, res) => {
    const valeurs = corpsReglagesSecurite.parse(req.body);
    const session = sessionDe(req);
    await Utilisateur.update(valeurs, { where: { idUtilisateur: session.titulaire.id } });
    if (valeurs.autoriseMultiAppareils === false) await securite.fermerAutresSessions(session);
    await lireSecurite(req, res);
  });
  routeur.post('/mot-de-passe', limite, client, controleur.changerMotDePasse);
  routeur.get('/sessions', client, controleur.listerSessions);
  routeur.delete('/sessions', client, controleur.fermerAutresSessions);
  routeur.delete('/sessions/:idSession', client, controleur.fermerSession);
  routeur.post('/totp/preparation', limite, client, controleur.preparerTotp);
  routeur.post('/totp/activation', limite, client, controleur.activerTotp);
  routeur.post('/totp/desactivation', limite, client, controleur.desactiverTotp);
  routeur.post('/codes-secours', limite, client, controleur.regenererCodesSecours);
  return routeur;
}

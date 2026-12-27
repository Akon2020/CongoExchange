import { randomInt } from 'node:crypto';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import { UniqueConstraintError, type Sequelize, type Transaction } from 'sequelize';
import {
  Consentement,
  PageContenu,
  Parrainage,
  Pays,
  Utilisateur,
  VersionPage,
} from '../../db/models';
import type { Coffre } from '../../lib/chiffrement';
import { ErreurMetier } from '../../lib/erreurs';
import { masquerEmail } from '../../lib/masquage';
import { verifierMotDePasse } from '../../lib/motDePasse';
import type { InfosRequete } from '../../lib/requete';
import type { TachesDeFond } from '../../lib/tachesDeFond';
import { transactionTracee } from '../../lib/transaction';
import { z } from '../../lib/zod';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { Messagerie } from '../notifications/messagerie';
import type { ServiceAppareils } from './appareils.service';
import type { CodeEmis, ServiceCodes } from './codes.service';
import type { ServiceDoubleAuthentification } from './doubleAuthentification.service';
import type { ServiceMotsDePasse } from './motsDePasse.service';
import type { JetonsSession, ServiceSessions } from './sessions.service';
import type { ServiceTentatives } from './tentatives.service';
import type { Titulaire } from './titulaire';

const USAGE_ETAPE = 'etape-client';
const DUREE_ETAPE_TOTP_MS = 10 * 60_000;
// Sans 0, 1, I, L, O ni U, pour un code facile à dicter.
const ALPHABET_PARRAINAGE = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

const schemaJetonEtape = z.object({
  id: z.string(),
  etape: z.enum(['verificationEmail', 'codeConnexion', 'totp']),
  idCode: z.string().optional(),
  emisLe: z.number(),
});
type JetonEtape = z.infer<typeof schemaJetonEtape>;

export interface EtapeAttendue {
  etape: JetonEtape['etape'];
  jetonEtape: string;
  /** Adresse masquée où le code a été envoyé, sauf pour une application d'authentification. */
  destination?: string;
  secondesAvantRenvoi?: number;
  dateExpiration: Date;
}

export interface SessionOuverte {
  etape: 'terminee';
  jetons: JetonsSession;
  identifiantAppareil: string;
}

export type ResultatConnexion = EtapeAttendue | SessionOuverte;

export interface DonneesInscription {
  prenom: string;
  nom: string;
  email: string;
  motDePasse: string;
  pays: string;
  telephone: string;
  estNumeroWhatsapp: boolean;
  codeParrainage?: string;
  langue?: 'fr' | 'en';
}

const etapeExpiree = () => new ErreurMetier(410, 'ETAPE_EXPIREE', 'Le délai est dépassé. Recommencez.');
const codeExpire = () =>
  new ErreurMetier(410, 'CODE_EXPIRE', 'Ce code a expiré. Demandez un nouveau code.');

function champInvalide(champ: string, message: string): ErreurMetier {
  return new ErreurMetier(422, 'VALIDATION_ECHOUEE', 'Certaines informations sont invalides.', {
    details: { champs: { [champ]: [message] } },
  });
}

export class ServiceAuth {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly coffre: Coffre,
    private readonly configuration: ServiceConfiguration,
    private readonly codes: ServiceCodes,
    private readonly tentatives: ServiceTentatives,
    private readonly sessions: ServiceSessions,
    private readonly appareils: ServiceAppareils,
    private readonly motsDePasse: ServiceMotsDePasse,
    private readonly doubleAuthentification: ServiceDoubleAuthentification,
    private readonly messagerie: Messagerie,
    private readonly taches: TachesDeFond,
    private readonly audit: ServiceAudit,
    private readonly urlWeb: string,
  ) {}

  async inscrire(donnees: DonneesInscription, infos: InfosRequete): Promise<EtapeAttendue> {
    const { email, prenom, nom, estNumeroWhatsapp } = donnees;
    const [pays, motDePasseHash, langueDefaut, deviseDefaut, themeDefaut] = await Promise.all([
      Pays.findOne({ where: { codeIso2: donnees.pays, estActif: true } }),
      this.motsDePasse.validerEtHacher('client', donnees.motDePasse),
      this.configuration.lire('affichage.langueDefaut'),
      this.configuration.lire('affichage.deviseDefaut'),
      this.configuration.lire('affichage.themeDefaut'),
    ]);
    if (!pays?.inscriptionsOuvertes) {
      throw champInvalide('pays', 'Les inscriptions ne sont pas ouvertes dans ce pays');
    }
    const telephone = this.normaliserTelephone(donnees.telephone, pays);
    const parrain = donnees.codeParrainage
      ? await Utilisateur.findOne({ where: { codeParrainage: donnees.codeParrainage, statut: 'actif' } })
      : null;
    if (donnees.codeParrainage && !parrain?.dateVerificationEmail) {
      throw champInvalide('codeParrainage', 'Ce code de parrainage est inconnu');
    }

    const valeurs = {
      prenom,
      nom,
      email,
      telephone,
      estNumeroWhatsapp,
      idPays: pays.idPays,
      motDePasseHash,
      idParrain: parrain?.idUtilisateur ?? null,
      langue: donnees.langue ?? langueDefaut,
      codeDeviseAffichage: deviseDefaut,
      theme: themeDefaut,
    };
    const enregistrer = () =>
      transactionTracee(this.sequelize, async (transaction) => {
        const existant = await Utilisateur.findOne({
          where: { email },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (existant?.dateVerificationEmail) {
          return new ErreurMetier(409, 'EMAIL_DEJA_UTILISE', 'Un compte existe déjà avec cet email.');
        }
        // Un email jamais vérifié n'appartient à personne : l'inscription est reprise à zéro.
        const utilisateur = existant
          ? await existant.update(valeurs, { transaction })
          : await Utilisateur.create(
              { ...valeurs, codeParrainage: await this.nouveauCodeParrainage(transaction) },
              { transaction },
            );
        const { idUtilisateur } = utilisateur;
        await this.enregistrerParrainage(idUtilisateur, valeurs.idParrain, transaction);
        await this.enregistrerConsentements(idUtilisateur, valeurs.langue, infos, transaction);
        const emission = await this.codes.emettre(
          { type: 'client', id: idUtilisateur },
          'verificationEmail',
          email,
          transaction,
          // Le code précédent est lié à l'ancien mot de passe : il ne doit pas être réutilisé.
          { renvoiDemande: existant !== null },
        );
        await this.audit.enregistrer(
          {
            acteur: { type: 'client', id: idUtilisateur },
            action: 'client.inscription',
            entite: 'utilisateurs',
            idEntite: idUtilisateur,
            infos,
          },
          transaction,
        );
        return { utilisateur, emission };
      });

    try {
      const { utilisateur, emission } = await enregistrer();
      return await this.annoncerCode(utilisateur, 'verificationEmail', emission);
    } catch (erreur) {
      // Deux inscriptions simultanées avec le même email.
      if (erreur instanceof UniqueConstraintError) {
        throw new ErreurMetier(409, 'EMAIL_DEJA_UTILISE', 'Un compte existe déjà avec cet email.');
      }
      throw erreur;
    }
  }

  /** « Modifier l'adresse email », tant que l'adresse n'est pas vérifiée. */
  async changerEmailInscription(jeton: string, email: string): Promise<EtapeAttendue> {
    const contenu = this.ouvrirEtape(jeton, ['verificationEmail']);
    const { utilisateur, emission } = await transactionTracee(this.sequelize, async (transaction) => {
      const utilisateur = await this.verrouiller(contenu, transaction);
      if (utilisateur.dateVerificationEmail) return etapeExpiree();
      const occupant = await Utilisateur.findOne({ where: { email }, transaction });
      if (occupant && occupant.idUtilisateur !== utilisateur.idUtilisateur) {
        return new ErreurMetier(409, 'EMAIL_DEJA_UTILISE', 'Un compte existe déjà avec cet email.');
      }
      await utilisateur.update({ email }, { transaction });
      const titulaire = { type: 'client', id: utilisateur.idUtilisateur } as const;
      const emission = await this.codes.emettre(titulaire, 'verificationEmail', email, transaction);
      return { utilisateur, emission };
    });
    return this.annoncerCode(utilisateur, 'verificationEmail', emission);
  }

  async connecter(email: string, motDePasse: string, infos: InfosRequete): Promise<ResultatConnexion> {
    await this.tentatives.refuserIpBloquee(infos.adresseIp);
    const { utilisateur, suite } = await transactionTracee(this.sequelize, async (transaction) => {
      // Le verrou met en série les essais sur un même compte.
      const utilisateur = await Utilisateur.findOne({
        where: { email },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const cible = this.cible(utilisateur, email);
      const blocage = await this.tentatives.verifierBlocage(cible, infos, transaction);
      if (blocage) return blocage;
      const correct = await verifierMotDePasse(utilisateur?.motDePasseHash, motDePasse);
      if (!utilisateur || !correct || utilisateur.statut === 'ferme') {
        return this.tentatives.echouer(cible, infos, 'motDePasse', transaction);
      }
      if (utilisateur.statut === 'suspendu') {
        await this.tentatives.noter(cible, infos, 'compteSuspendu', transaction);
        return new ErreurMetier(403, 'COMPTE_SUSPENDU', "Votre compte est suspendu. Contactez l'assistance.");
      }
      return { utilisateur, suite: await this.etapeSuivante(utilisateur, infos, transaction) };
    });
    if (suite.etape === 'terminee') return suite;
    if (suite.etape === 'totp') return this.demanderTotp(utilisateur);
    return this.annoncerCode(utilisateur, suite.etape, suite.emission);
  }

  /** Valide le code reçu par email, celui de l'application d'authentification ou un code de secours. */
  async validerEtape(
    jeton: string,
    code: string,
    etapes: JetonEtape['etape'][],
    infos: InfosRequete,
  ): Promise<ResultatConnexion> {
    const contenu = this.ouvrirEtape(jeton, etapes);
    const resultat = await transactionTracee(this.sequelize, async (transaction) => {
      const utilisateur = await this.verrouiller(contenu, transaction);
      const cible = this.cible(utilisateur, utilisateur.email);
      const titulaire: Titulaire = { type: 'client', id: utilisateur.idUtilisateur };

      if (contenu.etape === 'totp') {
        const blocage = await this.tentatives.verifierBlocage(cible, infos, transaction);
        if (blocage) return blocage;
        const correct = await this.doubleAuthentification.verifier(titulaire, utilisateur, code, transaction);
        if (!correct) return this.tentatives.echouer(cible, infos, 'codeInvalide', transaction);
        return this.ouvrirSession(utilisateur, infos, transaction);
      }

      const objet = contenu.etape === 'codeConnexion' ? 'connexion' : 'verificationEmail';
      const verification = await this.codes.verifier(titulaire, objet, code, transaction, contenu.idCode);
      if (verification.statut === 'expire') return codeExpire();
      if (verification.statut === 'incorrect') {
        return new ErreurMetier(422, 'CODE_INVALIDE', 'Code incorrect. Vérifiez le dernier email reçu.', {
          details: { essaisRestants: verification.essaisRestants },
        });
      }
      if (contenu.etape === 'verificationEmail') {
        await utilisateur.update({ dateVerificationEmail: new Date() }, { transaction });
        if (utilisateur.dateActivationTotp) return { etape: 'totp' as const, utilisateur };
      }
      return this.ouvrirSession(utilisateur, infos, transaction);
    });
    return resultat.etape === 'totp' ? this.demanderTotp(resultat.utilisateur) : resultat;
  }

  async renvoyerCode(jeton: string): Promise<EtapeAttendue> {
    const contenu = this.ouvrirEtape(jeton, ['verificationEmail', 'codeConnexion']);
    const etape = contenu.etape === 'codeConnexion' ? 'codeConnexion' : 'verificationEmail';
    const { utilisateur, emission } = await transactionTracee(this.sequelize, async (transaction) => {
      const utilisateur = await this.verrouiller(contenu, transaction);
      const emission = await this.codes.emettre(
        { type: 'client', id: utilisateur.idUtilisateur },
        etape === 'codeConnexion' ? 'connexion' : 'verificationEmail',
        utilisateur.email,
        transaction,
        { renvoiDemande: true },
      );
      return { utilisateur, emission };
    });
    return this.annoncerCode(utilisateur, etape, emission);
  }

  /**
   * Envoie un lien (web) ou un code (mobile). Le traitement se fait après la réponse :
   * ni son contenu ni sa durée ne révèlent l'existence du compte.
   */
  demanderReinitialisation(email: string, forme: 'lien' | 'code'): void {
    this.taches.lancer('reinitialisationMotDePasse', async () => {
      const envoi = await this.sequelize.transaction(async (transaction) => {
        const utilisateur = await Utilisateur.findOne({
          where: { email },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!utilisateur || utilisateur.statut === 'ferme') return null;
        const titulaire: Titulaire = { type: 'client', id: utilisateur.idUtilisateur };
        if (!(await this.codes.peutEnvoyerLien(titulaire, transaction))) return null;
        if (forme === 'lien') {
          return { utilisateur, lien: await this.codes.emettreLien(titulaire, email, transaction) };
        }
        const { code } = await this.codes.emettre(titulaire, 'reinitialisationMotDePasse', email, transaction);
        return { utilisateur, code };
      });
      if (!envoi) return;
      const { utilisateur, lien, code } = envoi;
      if (lien) {
        await this.messagerie.envoyer({
          modele: 'reinitialisationMotDePasse',
          destinataire: email,
          langue: utilisateur.langue,
          idUtilisateur: utilisateur.idUtilisateur,
          variables: {
            prenom: utilisateur.prenom,
            // Après le dièse : le jeton n'est envoyé ni au serveur web ni à ses journaux.
            lien: `${this.urlWeb}${utilisateur.langue === 'en' ? '/en' : ''}/reinitialisation#jeton=${lien}`,
            minutes: String(await this.configuration.lire('motDePasse.lienValiditeMinutes')),
          },
        });
      } else if (code) {
        await this.envoyerCode(utilisateur, code);
      }
    });
  }

  /** Échange le code reçu sur mobile contre le jeton qui permet de choisir le mot de passe. */
  async verifierCodeReinitialisation(email: string, code: string): Promise<string> {
    return transactionTracee(this.sequelize, async (transaction) => {
      const utilisateur = await Utilisateur.findOne({
        where: { email },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      const titulaire: Titulaire | null = utilisateur && { type: 'client', id: utilisateur.idUtilisateur };
      const resultat =
        titulaire &&
        (await this.codes.verifier(titulaire, 'reinitialisationMotDePasse', code, transaction));
      // Même réponse pour un compte inconnu, un code faux ou un code expiré.
      if (!titulaire || resultat?.statut !== 'correct') {
        return new ErreurMetier(422, 'CODE_INVALIDE', 'Code incorrect ou expiré.');
      }
      return this.codes.emettreLien(titulaire, email, transaction);
    });
  }

  async reinitialiserMotDePasse(jeton: string, motDePasse: string, infos: InfosRequete): Promise<void> {
    const motDePasseHash = await this.motsDePasse.validerEtHacher('client', motDePasse);
    const utilisateur = await transactionTracee(this.sequelize, async (transaction) => {
      const titulaire = await this.codes.consommerLien('client', jeton, transaction);
      const utilisateur =
        titulaire &&
        (await Utilisateur.findByPk(titulaire.id, { transaction, lock: transaction.LOCK.UPDATE }));
      if (!titulaire || !utilisateur || utilisateur.statut === 'ferme') {
        return new ErreurMetier(410, 'LIEN_EXPIRE', 'Ce lien a expiré ou a déjà été utilisé.');
      }
      const maintenant = new Date();
      await utilisateur.update(
        {
          motDePasseHash,
          dateModificationMotDePasse: maintenant,
          // Le lien prouve l'accès à la boîte de réception.
          dateVerificationEmail: utilisateur.dateVerificationEmail ?? maintenant,
        },
        { transaction },
      );
      await this.sessions.revoquer(titulaire, {}, transaction);
      await this.audit.enregistrer(
        {
          acteur: { type: 'client', id: titulaire.id },
          action: 'client.motDePasseReinitialise',
          entite: 'utilisateurs',
          idEntite: titulaire.id,
          infos,
        },
        transaction,
      );
      return utilisateur;
    });
    this.annoncerMotDePasseModifie(utilisateur);
  }

  annoncerMotDePasseModifie({ email, langue, idUtilisateur, prenom }: Utilisateur): void {
    this.taches.lancer('motDePasseModifie', () =>
      this.messagerie.envoyer({
        modele: 'motDePasseModifie',
        destinataire: email,
        langue,
        idUtilisateur,
        variables: { prenom },
      }),
    );
  }

  private cible(utilisateur: Utilisateur | null, email: string) {
    return {
      titulaire: utilisateur && ({ type: 'client', id: utilisateur.idUtilisateur } as const),
      identifiantMasque: masquerEmail(email),
      depuis: utilisateur?.dateModificationMotDePasse ?? null,
    };
  }

  private async etapeSuivante(utilisateur: Utilisateur, infos: InfosRequete, transaction: Transaction) {
    const { idUtilisateur, email } = utilisateur;
    const titulaire: Titulaire = { type: 'client', id: idUtilisateur };
    if (!utilisateur.dateVerificationEmail) {
      const emission = await this.codes.emettre(titulaire, 'verificationEmail', email, transaction);
      return { etape: 'verificationEmail' as const, emission };
    }
    if (utilisateur.dateActivationTotp) return { etape: 'totp' as const };
    if (
      utilisateur.exigeCodeNouvelAppareil &&
      !(await this.appareils.estConnu(idUtilisateur, infos.identifiantAppareil))
    ) {
      const emission = await this.codes.emettre(titulaire, 'connexion', email, transaction);
      return { etape: 'codeConnexion' as const, emission };
    }
    return this.ouvrirSession(utilisateur, infos, transaction);
  }

  private async ouvrirSession(
    utilisateur: Utilisateur,
    infos: InfosRequete,
    transaction: Transaction,
  ): Promise<SessionOuverte> {
    const titulaire: Titulaire = { type: 'client', id: utilisateur.idUtilisateur };
    if (!utilisateur.autoriseMultiAppareils) await this.sessions.revoquer(titulaire, {}, transaction);
    const appareil = await this.appareils.enregistrer(titulaire.id, infos, transaction);
    const jetons = await this.sessions.ouvrir(titulaire, infos, transaction, appareil.idAppareil);
    await utilisateur.update({ dateDerniereConnexion: new Date() }, { transaction });
    await this.tentatives.noter(this.cible(utilisateur, utilisateur.email), infos, null, transaction);
    return { etape: 'terminee', jetons, identifiantAppareil: appareil.identifiantAppareil };
  }

  private ouvrirEtape(jeton: string, etapes: JetonEtape['etape'][]): JetonEtape {
    const contenu = this.coffre.ouvrir(USAGE_ETAPE, jeton, schemaJetonEtape);
    if (!contenu || !etapes.includes(contenu.etape)) throw etapeExpiree();
    return contenu;
  }

  /** Relit le compte. Une étape commencée avant un changement de mot de passe n'est plus valable. */
  private async verrouiller({ id, emisLe }: JetonEtape, transaction: Transaction): Promise<Utilisateur> {
    const utilisateur = await Utilisateur.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (
      utilisateur?.statut !== 'actif' ||
      emisLe < (utilisateur.dateModificationMotDePasse?.getTime() ?? 0)
    ) {
      throw etapeExpiree();
    }
    return utilisateur;
  }

  private sceller(contenu: Omit<JetonEtape, 'emisLe'>, dateExpiration: Date): string {
    return this.coffre.sceller(USAGE_ETAPE, { ...contenu, emisLe: Date.now() }, dateExpiration);
  }

  private demanderTotp({ idUtilisateur: id }: Utilisateur): EtapeAttendue {
    const dateExpiration = new Date(Date.now() + DUREE_ETAPE_TOTP_MS);
    return { etape: 'totp', jetonEtape: this.sceller({ id, etape: 'totp' }, dateExpiration), dateExpiration };
  }

  private async annoncerCode(
    utilisateur: Utilisateur,
    etape: 'verificationEmail' | 'codeConnexion',
    { idCode, code, dateExpiration, secondesAvantRenvoi }: CodeEmis,
  ): Promise<EtapeAttendue> {
    if (code && !(await this.envoyerCode(utilisateur, code))) {
      throw new ErreurMetier(503, 'EMAIL_NON_ENVOYE', "L'email n'a pas pu être envoyé. Réessayez dans une minute.");
    }
    return {
      etape,
      jetonEtape: this.sceller({ id: utilisateur.idUtilisateur, etape, idCode }, dateExpiration),
      destination: masquerEmail(utilisateur.email),
      secondesAvantRenvoi,
      dateExpiration,
    };
  }

  private async envoyerCode(
    { email, langue, idUtilisateur, prenom }: Utilisateur,
    code: string,
  ): Promise<boolean> {
    const minutes = String(await this.configuration.lire('codes.dureeValiditeMinutes'));
    return this.messagerie.envoyer({
      modele: 'codeVerification',
      destinataire: email,
      langue,
      idUtilisateur,
      variables: { prenom, code, minutes },
    });
  }

  private normaliserTelephone(saisie: string, pays: Pays): string {
    const numero = parsePhoneNumberFromString(saisie, pays.codeIso2.toUpperCase() as CountryCode);
    if (!numero?.isValid() || `+${numero.countryCallingCode}` !== pays.indicatifTelephonique) {
      throw champInvalide('telephone', `Numéro invalide pour l'indicatif ${pays.indicatifTelephonique}`);
    }
    return numero.number;
  }

  private async nouveauCodeParrainage(transaction: Transaction): Promise<string> {
    for (;;) {
      const lettres = Array.from({ length: 6 }, () =>
        ALPHABET_PARRAINAGE.charAt(randomInt(ALPHABET_PARRAINAGE.length)),
      ).join('');
      const codeParrainage = `CE-${lettres}`;
      if ((await Utilisateur.count({ where: { codeParrainage }, transaction })) === 0) return codeParrainage;
    }
  }

  private async enregistrerParrainage(
    idFilleul: string,
    idParrain: string | null,
    transaction: Transaction,
  ): Promise<void> {
    await Parrainage.destroy({ where: { idFilleul }, transaction });
    if (!idParrain || !(await this.configuration.lire('parrainage.actif'))) return;
    const montantGain = await this.configuration.lire('parrainage.gainParInscription');
    await Parrainage.create({ idParrain, idFilleul, montantGain }, { transaction });
  }

  private async enregistrerConsentements(
    idUtilisateur: string,
    langue: string,
    { adresseIp }: InfosRequete,
    transaction: Transaction,
  ): Promise<void> {
    const documents = [
      { type: 'conditionsGenerales', slug: 'conditions-generales' },
      { type: 'confidentialite', slug: 'politique-de-confidentialite' },
    ] as const;
    for (const { type, slug } of documents) {
      const page = await PageContenu.findOne({ where: { slug }, transaction });
      const version =
        page &&
        (await VersionPage.findOne({
          where: { idPageContenu: page.idPageContenu, langue, statut: 'publiee' },
          order: [['datePublication', 'DESC']],
          transaction,
        }));
      await Consentement.create(
        { idUtilisateur, type, versionDocument: version?.numeroVersion ?? null, estAccepte: true, adresseIp },
        { transaction },
      );
    }
  }
}

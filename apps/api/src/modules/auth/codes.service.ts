import { randomInt } from 'node:crypto';
import { Op, type Transaction } from 'sequelize';
import { CodeVerification } from '../../db/models';
import { egales, jetonAleatoire, type Coffre } from '../../lib/chiffrement';
import { ErreurMetier } from '../../lib/erreurs';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import { cleTitulaire, type Titulaire } from './titulaire';

export type ObjetCode =
  | 'verificationEmail'
  | 'connexion'
  | 'reinitialisationMotDePasse'
  | 'retrait'
  | 'changementNumero';

export interface CodeEmis {
  idCode: string;
  /** Absent si un code envoyé à l'instant est encore valable : il n'est pas renvoyé. */
  code?: string;
  dateExpiration: Date;
  secondesAvantRenvoi: number;
}

export type ResultatCode = { statut: 'correct' } | { statut: 'incorrect'; essaisRestants: number } | { statut: 'expire' };

/** Erreur à renvoyer (et non à lever) pour garder le compte des essais, ou null si le code est correct. */
export function refuserCode(resultat: ResultatCode): ErreurMetier | null {
  if (resultat.statut === 'correct') return null;
  if (resultat.statut === 'expire') {
    return new ErreurMetier(410, 'CODE_EXPIRE', 'Ce code a expiré. Demandez un nouveau code.');
  }
  return new ErreurMetier(422, 'CODE_INVALIDE', 'Code incorrect. Vérifiez le dernier email reçu.', {
    details: { essaisRestants: resultat.essaisRestants },
  });
}

interface CibleCode {
  /** Lie la vérification à la demande qui a produit le code. */
  idCode?: string;
  /** Ordre ou numéro pour lequel le code a été émis. */
  referenceCible?: string;
}

const USAGE = 'codes';
const HEURE_MS = 3_600_000;

/** Codes à 6 chiffres et liens à usage unique. L'appelant verrouille d'abord la ligne du titulaire. */
export class ServiceCodes {
  constructor(
    private readonly coffre: Coffre,
    private readonly configuration: ServiceConfiguration,
  ) {}

  async emettre(
    titulaire: Titulaire,
    objet: ObjetCode,
    destination: string,
    transaction: Transaction,
    { renvoiDemande = false, referenceCible }: { renvoiDemande?: boolean; referenceCible?: string } = {},
  ): Promise<CodeEmis> {
    const [delaiRenvoi, validite, maximumParHeure] = await Promise.all([
      this.configuration.lire('codes.delaiRenvoiSecondes'),
      this.configuration.lire('codes.dureeValiditeMinutes'),
      this.configuration.lire('codes.envoisMaximumParHeure'),
    ]);
    const maintenant = Date.now();
    const recents = await CodeVerification.findAll({
      where: {
        ...cleTitulaire(titulaire),
        objet,
        dateCreation: { [Op.gt]: new Date(maintenant - HEURE_MS) },
      },
      order: [['idCodeVerification', 'DESC']],
      transaction,
    });
    const dernier = recents[0];
    const attente = dernier
      ? Math.ceil((dernier.dateCreation.getTime() + delaiRenvoi * 1000 - maintenant) / 1000)
      : 0;
    if (dernier && attente > 0) {
      const reutilisable =
        !dernier.dateUtilisation &&
        dernier.dateExpiration.getTime() > maintenant &&
        dernier.destination === destination &&
        dernier.referenceCible === (referenceCible ?? null);
      if (reutilisable && !renvoiDemande) {
        return {
          idCode: dernier.idCodeVerification,
          dateExpiration: dernier.dateExpiration,
          secondesAvantRenvoi: attente,
        };
      }
      if (renvoiDemande || dernier.destination === destination) {
        throw new ErreurMetier(429, 'CODE_DEJA_ENVOYE', 'Attendez avant de demander un nouveau code.', {
          details: { secondesAvantRenvoi: attente },
        });
      }
    }
    if (recents.length >= maximumParHeure) {
      throw new ErreurMetier(429, 'TROP_DE_CODES', 'Trop de codes demandés. Réessayez dans une heure.');
    }

    await this.annuler(titulaire, objet, transaction);
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const dateExpiration = new Date(maintenant + validite * 60_000);
    const { idCodeVerification } = await CodeVerification.create(
      {
        ...cleTitulaire(titulaire),
        objet,
        canal: 'email',
        destination,
        codeHash: this.coffre.empreinte(USAGE, code),
        referenceCible: referenceCible ?? null,
        dateExpiration,
      },
      { transaction },
    );
    return { idCode: idCodeVerification, code, dateExpiration, secondesAvantRenvoi: delaiRenvoi };
  }

  async verifier(
    titulaire: Titulaire,
    objet: ObjetCode,
    code: string,
    transaction: Transaction,
    { idCode, referenceCible }: CibleCode = {},
  ): Promise<ResultatCode> {
    const essaisMaximum = await this.configuration.lire('codes.essaisMaximum');
    const ligne = await CodeVerification.findOne({
      where: {
        ...cleTitulaire(titulaire),
        objet,
        dateUtilisation: null,
        dateExpiration: { [Op.gt]: new Date() },
        ...(idCode ? { idCodeVerification: idCode } : {}),
        ...(referenceCible ? { referenceCible } : {}),
      },
      order: [['idCodeVerification', 'DESC']],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!ligne || ligne.nombreEssais >= essaisMaximum) return { statut: 'expire' };
    if (!egales(ligne.codeHash, this.coffre.empreinte(USAGE, code))) {
      const nombreEssais = ligne.nombreEssais + 1;
      await ligne.update({ nombreEssais }, { transaction });
      return { statut: 'incorrect', essaisRestants: essaisMaximum - nombreEssais };
    }
    await ligne.update({ dateUtilisation: new Date() }, { transaction });
    return { statut: 'correct' };
  }

  /** Crée le jeton d'un lien de réinitialisation, et annule les précédents. */
  async emettreLien(titulaire: Titulaire, destination: string, transaction: Transaction): Promise<string> {
    const minutes = await this.configuration.lire('motDePasse.lienValiditeMinutes');
    const jeton = jetonAleatoire();
    await this.annuler(titulaire, 'reinitialisationMotDePasse', transaction);
    await CodeVerification.create(
      {
        ...cleTitulaire(titulaire),
        objet: 'reinitialisationMotDePasse',
        canal: 'email',
        destination,
        codeHash: this.coffre.empreinte(USAGE, jeton),
        dateExpiration: new Date(Date.now() + minutes * 60_000),
      },
      { transaction },
    );
    return jeton;
  }

  /** Vrai si un nouveau lien peut être envoyé : mêmes limites que pour un code. */
  async peutEnvoyerLien(titulaire: Titulaire, transaction: Transaction): Promise<boolean> {
    const [delaiRenvoi, maximumParHeure] = await Promise.all([
      this.configuration.lire('codes.delaiRenvoiSecondes'),
      this.configuration.lire('codes.envoisMaximumParHeure'),
    ]);
    const maintenant = Date.now();
    const recents = await CodeVerification.findAll({
      where: {
        ...cleTitulaire(titulaire),
        objet: 'reinitialisationMotDePasse',
        dateCreation: { [Op.gt]: new Date(maintenant - HEURE_MS) },
      },
      transaction,
    });
    return (
      recents.length < maximumParHeure &&
      recents.every(({ dateCreation }) => dateCreation.getTime() + delaiRenvoi * 1000 <= maintenant)
    );
  }

  /** Consomme un lien et renvoie son titulaire, ou null s'il est inconnu, expiré ou déjà utilisé. */
  async consommerLien(
    type: Titulaire['type'],
    jeton: string,
    transaction: Transaction,
  ): Promise<Titulaire | null> {
    const ligne = await CodeVerification.findOne({
      where: {
        codeHash: this.coffre.empreinte(USAGE, jeton),
        objet: 'reinitialisationMotDePasse',
        dateUtilisation: null,
        dateExpiration: { [Op.gt]: new Date() },
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const id = type === 'client' ? ligne?.idUtilisateur : ligne?.idMembre;
    if (!ligne || !id) return null;
    await ligne.update({ dateUtilisation: new Date() }, { transaction });
    return { type, id };
  }

  private async annuler(titulaire: Titulaire, objet: ObjetCode, transaction: Transaction): Promise<void> {
    const maintenant = new Date();
    await CodeVerification.update(
      { dateExpiration: maintenant },
      {
        where: {
          ...cleTitulaire(titulaire),
          objet,
          dateUtilisation: null,
          dateExpiration: { [Op.gt]: maintenant },
        },
        transaction,
      },
    );
  }
}

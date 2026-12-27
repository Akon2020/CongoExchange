import type { Sequelize, Transaction } from 'sequelize';
import { MembreEquipe, Utilisateur } from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';
import { verifierMotDePasse } from '../../lib/motDePasse';
import type { InfosRequete } from '../../lib/requete';
import { transactionTracee } from '../../lib/transaction';
import type { ServiceAudit } from '../audit/audit.service';
import {
  NOMBRE_CODES_SECOURS,
  type Compte,
  type PreparationTotp,
  type ServiceDoubleAuthentification,
} from '../auth/doubleAuthentification.service';
import type { ServiceMotsDePasse } from '../auth/motsDePasse.service';
import type { ServiceSessions, SessionActive } from '../auth/sessions.service';
import type { ServiceTentatives } from '../auth/tentatives.service';
import { acteurAudit, type Titulaire } from '../auth/titulaire';
import { masquerEmail } from '../../lib/masquage';

export interface Confirmation {
  motDePasse: string;
  /** Code de l'application ou code de secours, exigé si elle est active. */
  code?: string;
}

/** Sécurité d'un compte connecté : mot de passe, sessions, application d'authentification. */
export class ServiceSecuriteCompte {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly sessions: ServiceSessions,
    private readonly tentatives: ServiceTentatives,
    private readonly motsDePasse: ServiceMotsDePasse,
    private readonly doubleAuthentification: ServiceDoubleAuthentification,
    private readonly audit: ServiceAudit,
  ) {}

  async lire({ titulaire }: SessionActive) {
    const compte = await this.compte(titulaire);
    return {
      dateModificationMotDePasse: compte.dateModificationMotDePasse,
      dateActivationTotp: compte.dateActivationTotp,
      codesSecoursRestants: await this.doubleAuthentification.compterCodesSecours(titulaire),
      codesSecoursTotal: NOMBRE_CODES_SECOURS,
    };
  }

  async listerSessions({ titulaire, idSession }: SessionActive) {
    const sessions = await this.sessions.listerActives(titulaire);
    return sessions.map((session) => ({
      idSession: session.idSession,
      nomAppareil: session.nomAppareil,
      plateforme: session.plateforme,
      ville: session.ville,
      dateDerniereActivite: session.dateDerniereActivite,
      estCourante: session.idSession === idSession,
    }));
  }

  async fermerSession({ titulaire }: SessionActive, idSession: string): Promise<void> {
    if ((await this.sessions.revoquer(titulaire, { seulement: idSession })) === 0) {
      throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette session est introuvable ou déjà fermée.');
    }
  }

  async fermerAutresSessions({ titulaire, idSession }: SessionActive): Promise<void> {
    await this.sessions.revoquer(titulaire, { sauf: idSession });
  }

  async changerMotDePasse(
    session: SessionActive,
    motDePasseActuel: string,
    nouveauMotDePasse: string,
    infos: InfosRequete,
  ): Promise<Compte> {
    const { titulaire, idSession } = session;
    const motDePasseHash = await this.motsDePasse.validerEtHacher(
      titulaire.type,
      nouveauMotDePasse,
      'nouveauMotDePasse',
    );
    return this.modifier(titulaire, { motDePasse: motDePasseActuel }, infos, 'motDePasseModifie', false, async (compte, transaction) => {
      const valeurs = { motDePasseHash, dateModificationMotDePasse: new Date() };
      if (compte instanceof Utilisateur) await compte.update(valeurs, { transaction });
      else await compte.update(valeurs, { transaction });
      await this.sessions.revoquer(titulaire, { sauf: idSession }, transaction);
      return compte;
    });
  }

  async preparerTotp(
    { titulaire }: SessionActive,
    confirmation: Confirmation,
    infos: InfosRequete,
  ): Promise<PreparationTotp> {
    return transactionTracee(this.sequelize, async (transaction) => {
      const compte = await this.compte(titulaire, transaction);
      const refus = await this.confirmer(titulaire, compte, confirmation, true, infos, transaction);
      return refus ?? this.doubleAuthentification.preparer(titulaire, compte.email);
    });
  }

  async activerTotp(
    { titulaire, idSession }: SessionActive,
    jetonActivation: string,
    code: string,
    infos: InfosRequete,
  ): Promise<string[]> {
    return transactionTracee(this.sequelize, async (transaction) => {
      const compte = await this.compte(titulaire, transaction);
      const codes = await this.doubleAuthentification.activer(
        titulaire,
        compte,
        jetonActivation,
        code,
        transaction,
      );
      await this.sessions.revoquer(titulaire, { sauf: idSession }, transaction);
      await this.tracer(titulaire, 'totpActive', infos, transaction);
      return codes;
    });
  }

  /** Réservé aux clients : l'application est obligatoire pour l'équipe. */
  async desactiverTotp(
    { titulaire }: SessionActive,
    confirmation: Confirmation,
    infos: InfosRequete,
  ): Promise<void> {
    await this.modifier(titulaire, confirmation, infos, 'totpDesactive', true, (compte, transaction) =>
      this.doubleAuthentification.desactiver(titulaire, compte, transaction),
    );
  }

  async regenererCodesSecours(
    { titulaire }: SessionActive,
    confirmation: Confirmation,
    infos: InfosRequete,
  ): Promise<string[]> {
    return this.modifier(titulaire, confirmation, infos, 'codesSecoursRegeneres', true, (compte, transaction) => {
      if (!compte.dateActivationTotp) {
        throw new ErreurMetier(409, 'TOTP_INACTIF', "L'application d'authentification n'est pas active.");
      }
      return this.doubleAuthentification.regenererCodesSecours(titulaire, transaction);
    });
  }

  private async modifier<T>(
    titulaire: Titulaire,
    confirmation: Confirmation,
    infos: InfosRequete,
    action: string,
    exigerCode: boolean,
    traitement: (compte: Compte, transaction: Transaction) => Promise<T>,
  ): Promise<T> {
    return transactionTracee<T>(this.sequelize, async (transaction) => {
      const compte = await this.compte(titulaire, transaction);
      const refus = await this.confirmer(titulaire, compte, confirmation, exigerCode, infos, transaction);
      if (refus) return refus;
      const resultat = await traitement(compte, transaction);
      await this.tracer(titulaire, action, infos, transaction);
      return resultat;
    });
  }

  /** Redemande le mot de passe, et le code si l'application est active : une session volée ne suffit pas. */
  private async confirmer(
    titulaire: Titulaire,
    compte: Compte,
    { motDePasse, code }: Confirmation,
    exigerCode: boolean,
    infos: InfosRequete,
    transaction: Transaction,
  ): Promise<ErreurMetier | null> {
    const cible = {
      titulaire,
      identifiantMasque: masquerEmail(compte.email),
      depuis: compte.dateModificationMotDePasse,
    };
    const blocage = await this.tentatives.verifierBlocage(cible, infos, transaction);
    if (blocage) return blocage;
    if (!(await verifierMotDePasse(compte.motDePasseHash, motDePasse))) {
      const { statut, code: codeErreur, details } = await this.tentatives.echouer(
        cible,
        infos,
        'motDePasse',
        transaction,
      );
      // 422 et non 401 : la session reste valable, seule la confirmation est refusée.
      return codeErreur === 'COMPTE_BLOQUE'
        ? new ErreurMetier(statut, codeErreur, "Trop d'essais. Réessayez plus tard.", { details })
        : new ErreurMetier(422, 'MOT_DE_PASSE_INCORRECT', 'Mot de passe incorrect.', { details });
    }
    if (!exigerCode || !compte.dateActivationTotp) return null;
    if (!code) {
      return new ErreurMetier(422, 'CODE_REQUIS', "Saisissez le code de votre application d'authentification.");
    }
    if (await this.doubleAuthentification.verifier(titulaire, compte, code, transaction)) return null;
    const refus = await this.tentatives.echouer(cible, infos, 'codeInvalide', transaction);
    return refus.code === 'COMPTE_BLOQUE'
      ? refus
      : new ErreurMetier(422, refus.code, refus.message, { details: refus.details });
  }

  private async compte({ type, id }: Titulaire, transaction?: Transaction): Promise<Compte> {
    const options = {
      transaction,
      rejectOnEmpty: true as const,
      ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}),
    };
    return type === 'client' ? Utilisateur.findByPk(id, options) : MembreEquipe.findByPk(id, options);
  }

  private tracer(titulaire: Titulaire, action: string, infos: InfosRequete, transaction: Transaction) {
    const estClient = titulaire.type === 'client';
    return this.audit.enregistrer(
      {
        acteur: acteurAudit(titulaire),
        action: `${estClient ? 'client' : 'membre'}.${action}`,
        entite: estClient ? 'utilisateurs' : 'membresEquipe',
        idEntite: titulaire.id,
        infos,
      },
      transaction,
    );
  }
}

import { Op, type Sequelize, type Transaction } from 'sequelize';
import {
  CompteMarchand,
  CompteMobileMoney,
  OperateurMobileMoney,
  OperateurPays,
  Pays,
  Utilisateur,
} from '../../db/models';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import { masquerNumero } from '../../lib/masquage';
import type { InfosRequete } from '../../lib/requete';
import type { TachesDeFond } from '../../lib/tachesDeFond';
import { normaliserNumero } from '../../lib/telephone';
import { transactionTracee } from '../../lib/transaction';
import type { ServiceAudit } from '../audit/audit.service';
import { refuserCode, type ServiceCodes } from '../auth/codes.service';
import type { Messagerie } from '../notifications/messagerie';

export interface NumeroSaisi {
  operateur: string;
  numero: string;
}

const introuvable = () =>
  new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Ce compte Mobile Money est introuvable.');
const operateurFerme = () =>
  new ErreurMetier(409, 'OPERATEUR_INDISPONIBLE', "Cet opérateur n'est pas disponible pour le moment.");

/**
 * Comptes Mobile Money d'un client. Sans fournisseur de SMS, un numéro se confirme par un code envoyé par email :
 * `dateVerification` reste vide, et l'équipe contrôle le numéro et le nom à chaque ordre.
 */
export class ServiceComptesMobileMoney {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly codes: ServiceCodes,
    private readonly messagerie: Messagerie,
    private readonly taches: TachesDeFond,
    private readonly audit: ServiceAudit,
  ) {}

  async lister(idUtilisateur: string) {
    const comptes = await CompteMobileMoney.findAll({
      where: { idUtilisateur, dateRetrait: null },
      order: [['estParDefaut', 'DESC'], ['idCompteMobileMoney', 'ASC']],
    });
    const operateursPays = await OperateurPays.findAll({
      where: { idOperateurPays: comptes.map((compte) => compte.idOperateurPays) },
    });
    const operateurs = await OperateurMobileMoney.findAll({
      where: { idOperateur: operateursPays.map(({ idOperateur }) => idOperateur) },
    });
    return comptes.flatMap(({ idCompteMobileMoney, idOperateurPays, numero, nomTitulaire, estParDefaut, dateVerification }) => {
      const propose = operateursPays.find((o) => o.idOperateurPays === idOperateurPays);
      const operateur = operateurs.find((o) => o.idOperateur === propose?.idOperateur);
      if (!propose || !operateur) return [];
      return [
        {
          idCompteMobileMoney,
          operateur: { code: operateur.code, nom: operateur.nom, couleurMarque: operateur.couleurMarque },
          numeroMasque: masquerNumero(numero),
          nomTitulaire,
          estParDefaut,
          estVerifie: dateVerification !== null,
          estDisponible: propose.estActif,
        },
      ];
    });
  }

  /** Envoie le code qui confirme l'ajout de ce numéro, et de lui seul. */
  async demanderCode(idUtilisateur: string, saisie: NumeroSaisi) {
    const { client, numero, code, secondesAvantRenvoi } = await this.sequelize.transaction(async (transaction) => {
      const client = await verrouillerClient(idUtilisateur, transaction);
      const { numero } = await this.verifierSaisie(client, saisie, transaction);
      const emission = await this.codes.emettre(
        { type: 'client', id: idUtilisateur },
        'changementNumero',
        client.email,
        transaction,
        { renvoiDemande: true, referenceCible: numero },
      );
      return { client, numero, ...emission };
    });
    if (code) {
      this.taches.lancer('codeNumeroMobileMoney', () =>
        this.messagerie.envoyer({
          modele: 'codeNumeroMobileMoney',
          destinataire: client.email,
          langue: client.langue,
          idUtilisateur,
          variables: { prenom: client.prenom, code, numero },
        }),
      );
    }
    return { numero, secondesAvantRenvoi };
  }

  /** Le titulaire est toujours le client : le compte doit être à son nom. */
  async ajouter(idUtilisateur: string, { code, ...saisie }: NumeroSaisi & { code: string }, infos: InfosRequete) {
    await transactionTracee(this.sequelize, async (transaction) => {
      const client = await verrouillerClient(idUtilisateur, transaction);
      const { numero, idOperateurPays } = await this.verifierSaisie(client, saisie, transaction);
      const refus = refuserCode(
        await this.codes.verifier({ type: 'client', id: idUtilisateur }, 'changementNumero', code, transaction, {
          referenceCible: numero,
        }),
      );
      if (refus) return refus;

      const valeurs = {
        idOperateurPays,
        nomTitulaire: `${client.prenom} ${client.nom}`.slice(0, 120),
        estParDefaut: (await CompteMobileMoney.count({ where: { idUtilisateur, dateRetrait: null }, transaction })) === 0,
        dateRetrait: null,
      };
      // Un numéro retiré garde sa ligne, liée aux anciens ordres.
      const retire = await CompteMobileMoney.findOne({ where: { idUtilisateur, numero }, transaction });
      const compte = retire
        ? await retire.update(valeurs, { transaction })
        : await CompteMobileMoney.create({ ...valeurs, idUtilisateur, numero }, { transaction });
      await this.tracer('compteMobileMoney.ajoute', compte, infos, transaction);
      return null;
    });
    return this.lister(idUtilisateur);
  }

  async choisirParDefaut(idUtilisateur: string, idCompteMobileMoney: string) {
    await this.sequelize.transaction(async (transaction) => {
      await verrouillerClient(idUtilisateur, transaction);
      const compte = await this.trouver(idUtilisateur, idCompteMobileMoney, transaction);
      await CompteMobileMoney.update({ estParDefaut: false }, {
        where: { idUtilisateur, idCompteMobileMoney: { [Op.ne]: idCompteMobileMoney } },
        transaction,
      });
      await compte.update({ estParDefaut: true }, { transaction });
    });
    return this.lister(idUtilisateur);
  }

  /** Le compte disparaît des choix, mais reste lié aux ordres passés. */
  async retirer(idUtilisateur: string, idCompteMobileMoney: string, infos: InfosRequete) {
    await this.sequelize.transaction(async (transaction) => {
      await verrouillerClient(idUtilisateur, transaction);
      const compte = await this.trouver(idUtilisateur, idCompteMobileMoney, transaction);
      const { estParDefaut } = compte;
      await compte.update({ dateRetrait: new Date(), estParDefaut: false }, { transaction });
      if (estParDefaut) {
        const suivant = await CompteMobileMoney.findOne({
          where: { idUtilisateur, dateRetrait: null },
          order: [['idCompteMobileMoney', 'ASC']],
          transaction,
        });
        await suivant?.update({ estParDefaut: true }, { transaction });
      }
      await this.tracer('compteMobileMoney.retire', compte, infos, transaction);
    });
    return this.lister(idUtilisateur);
  }

  /** Compte du client et compte marchand du même opérateur, prêts pour un ordre. */
  async preparerOrdre(idUtilisateur: string, idCompteMobileMoney: string) {
    const compte = await this.trouver(idUtilisateur, idCompteMobileMoney);
    const operateurPays = await OperateurPays.findByPk(compte.idOperateurPays, { rejectOnEmpty: true });
    const compteMarchand = await trouverCompteMarchand(compte.idOperateurPays);
    if (!operateurPays.estActif || !compteMarchand) throw operateurFerme();
    return { compte, operateurPays, compteMarchand };
  }

  private async trouver(idUtilisateur: string, idCompteMobileMoney: string, transaction?: Transaction) {
    const compte = await CompteMobileMoney.findOne({
      where: { idCompteMobileMoney, idUtilisateur, dateRetrait: null },
      transaction,
    });
    if (!compte) throw introuvable();
    return compte;
  }

  private async verifierSaisie(client: Utilisateur, saisie: NumeroSaisi, transaction: Transaction) {
    const { idUtilisateur, idPays } = client;
    const pays = await Pays.findByPk(idPays, { rejectOnEmpty: true, transaction });
    const operateur = await OperateurMobileMoney.findOne({ where: { code: saisie.operateur }, transaction });
    const propose =
      operateur &&
      (await OperateurPays.findOne({
        where: { idPays, idOperateur: operateur.idOperateur, estActif: true },
        transaction,
      }));
    if (!propose) throw operateurFerme();
    const numero = normaliserNumero(saisie.numero, pays);
    if (!numero) throw refuserChamp('numero', `Numéro invalide pour l'indicatif ${pays.indicatifTelephonique}`);
    if ((await CompteMobileMoney.count({ where: { idUtilisateur, numero, dateRetrait: null }, transaction })) > 0) {
      throw new ErreurMetier(409, 'NUMERO_DEJA_ENREGISTRE', 'Ce numéro est déjà enregistré sur votre compte.');
    }
    return { numero, idOperateurPays: propose.idOperateurPays };
  }

  private async tracer(action: string, compte: CompteMobileMoney, infos: InfosRequete, transaction: Transaction) {
    await this.audit.enregistrer(
      {
        acteur: { type: 'client', id: compte.idUtilisateur },
        action,
        entite: 'comptesMobileMoney',
        idEntite: compte.idCompteMobileMoney,
        apres: { numero: masquerNumero(compte.numero) },
        infos,
      },
      transaction,
    );
  }
}

const verrouillerClient = (idUtilisateur: string, transaction: Transaction) =>
  Utilisateur.findByPk(idUtilisateur, { transaction, lock: transaction.LOCK.UPDATE, rejectOnEmpty: true });

/** Compte marchand en service chez un opérateur. */
export const trouverCompteMarchand = (idOperateurPays: string, transaction?: Transaction) =>
  CompteMarchand.findOne({ where: { idOperateurPays, estActif: true }, transaction });

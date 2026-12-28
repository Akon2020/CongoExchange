import type { Sequelize, Transaction } from 'sequelize';
import {
  CompteMobileMoney,
  ControleOperation,
  Cryptomonnaie,
  CryptoReseau,
  DetailAchat,
  DetailVente,
  Operation,
} from '../../db/models';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import type { ServiceAudit } from '../audit/audit.service';
import { trouverCompteMarchand } from '../comptesMobileMoney/comptesMobileMoney.service';
import type { ServiceFichiers } from '../fichiers/fichiers.service';
import type { ServiceRegistre } from '../registre/registre.service';
import { enregistrerPreuve } from './achatsVentes.service';
import { DEVISE_ORDRES } from './calculs';
import type { CodeControle } from './controles';
import { ecrireMotif } from './motifs';
import { mouvementAchat, mouvementVente } from './mouvements';
import { etapeRefusee, operationIntrouvable, type Auteur, type ServiceOperations } from './operations.service';
import type { Rejet, ValidationOrdre } from './suivi.schema';
import { exigerPaiementInedit, exigerTxidInedit } from './unicite';

const OUVERTS = ['paiementDeclare', 'enVerification'];

/** Traitement d'un achat ou d'une vente par l'équipe, de la prise en charge à la décision. */
export class ServiceTraitementOrdres {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly operations: ServiceOperations,
    private readonly registre: ServiceRegistre,
    private readonly fichiers: ServiceFichiers,
    private readonly audit: ServiceAudit,
  ) {}

  async prendreEnCharge(reference: string, reprendre: boolean, auteur: Auteur): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      const ordre = await this.verrouiller(reference, transaction);
      const { idMembreAssigne: ancien } = ordre;
      if (ancien && ancien !== auteur.idMembre && reprendre) await ordre.update({ idMembreAssigne: null }, { transaction });
      await this.assigner(ordre, auteur, transaction, ancien);
    });
  }

  async cocher(
    reference: string,
    controles: Partial<Record<CodeControle, boolean>>,
    auteur: Auteur,
  ): Promise<void> {
    await this.traiter(reference, auteur, async (ordre, transaction) => {
      const { idOperation } = ordre;
      const existants = await ControleOperation.findAll({ where: { idOperation }, transaction });
      const avant: Record<string, boolean> = {};
      const apres: Record<string, boolean> = {};
      for (const [code, estValide] of Object.entries(controles)) {
        const controle = existants.find((candidat) => candidat.code === code);
        if (!controle) throw refuserChamp(`controles.${code}`, 'Ce contrôle ne concerne pas cet ordre');
        if (controle.estValide === estValide) continue;
        avant[code] = controle.estValide;
        apres[code] = estValide;
        await controle.update({ estValide, idMembre: auteur.idMembre }, { transaction });
      }
      if (apres.confirmations !== undefined) await this.noterConfirmations(ordre, apres.confirmations, transaction);
      if (Object.keys(apres).length > 0) await this.tracer('ordre.controles', ordre, auteur, { avant, apres }, transaction);
    });
  }

  /** Le client reçoit la question par email et la retrouve dans l'historique de son ordre. */
  async demanderPrecision(reference: string, message: string, auteur: Auteur): Promise<void> {
    const ordre = await this.traiter(reference, auteur, async (operation, transaction) => {
      await this.operations.commenter(operation, { auteur, commentaire: message }, transaction);
      await this.tracer('ordre.precisionDemandee', operation, auteur, { motif: message }, transaction);
    });
    this.operations.annoncer('precisionDemandee', ordre, ordre.idUtilisateur, {
      montant: ordre.montantCrypto,
      unite: await lireSymbole(ordre),
      motif: message,
    });
  }

  async rejeter(reference: string, rejet: Rejet, auteur: Auteur): Promise<void> {
    const ordre = await this.traiter(reference, auteur, async (operation, transaction) => {
      const vente = await DetailVente.findByPk(operation.idOperation, { transaction });
      const estBloquee = vente?.depuisPortefeuilleInterne ?? false;
      await this.operations.rejeter(operation, rejet, { auteur, estBloquee }, transaction);
      await this.tracer('ordre.rejete', operation, auteur, { apres: rejet, motif: ecrireMotif(rejet, 'fr') }, transaction);
    });
    await this.operations.annoncerRejet(ordre, rejet);
  }

  /** Capture du paiement fait au client, pour une vente. */
  async joindrePreuve(reference: string, contenu: unknown, auteur: Auteur): Promise<void> {
    const exigerVente = ({ type }: Operation) => {
      if (type !== 'vente') throw etapeRefusee();
    };
    await this.traiter(reference, auteur, (ordre) => Promise.resolve(exigerVente(ordre)));
    const { idFichier } = await enregistrerPreuve(this.fichiers, { idMembre: auteur.idMembre }, contenu);
    await this.traiter(reference, auteur, async (ordre, transaction) => {
      const vente = await DetailVente.findByPk(ordre.idOperation, { transaction, rejectOnEmpty: true });
      const { idFichierPreuve: ancienne } = vente;
      await vente.update({ idFichierPreuve: idFichier }, { transaction });
      await this.fichiers.conserver([idFichier], transaction);
      if (ancienne) await this.fichiers.abandonner(ancienne, transaction);
      await this.tracer('ordre.preuveAjoutee', ordre, auteur, {}, transaction);
    });
  }

  /** Une capture montre un nom et un numéro : chaque lecture laisse une trace. */
  async lirePreuve(reference: string, auteur: Auteur) {
    const ordre = await Operation.findOne({ where: { reference, type: ['achat', 'vente'] } });
    if (!ordre) throw operationIntrouvable();
    const { idOperation, type } = ordre;
    const detail = type === 'achat' ? await DetailAchat.findByPk(idOperation) : await DetailVente.findByPk(idOperation);
    if (!detail?.idFichierPreuve) {
      throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', "Aucune preuve n'est jointe à cet ordre.");
    }
    const image = await this.fichiers.lire(detail.idFichierPreuve);
    await this.sequelize.transaction((transaction) => this.tracer('ordre.preuveConsultee', ordre, auteur, {}, transaction));
    return image;
  }

  /** Termine l'ordre : tous les contrôles sont cochés, le paiement est identifié et n'a jamais servi. */
  async valider(reference: string, saisie: ValidationOrdre, auteur: Auteur): Promise<void> {
    const ordre = await this.traiter(reference, auteur, async (operation, transaction) => {
      const { idOperation, type } = operation;
      const manquants = await ControleOperation.findAll({ where: { idOperation, estValide: false }, transaction });
      if (manquants.length > 0) {
        throw new ErreurMetier(422, 'CONTROLES_INCOMPLETS', 'Tous les contrôles doivent être cochés pour valider.', {
          details: { controles: manquants.map(({ code }) => code) },
        });
      }
      const lignes =
        type === 'achat'
          ? await this.finirAchat(operation, saisie, transaction)
          : await this.finirVente(operation, saisie, transaction);
      await this.registre.enregistrer(
        { libelle: `${type === 'achat' ? 'Achat' : 'Vente'} ${reference}`, idOperation, lignes },
        transaction,
      );
      await this.operations.changerStatut(operation, 'termine', { auteur }, transaction);
      await this.tracer('ordre.valide', operation, auteur, { apres: saisie }, transaction);
    });
    const { type, montantFiat, montantCrypto, idUtilisateur } = ordre;
    if (type === 'achat') {
      this.operations.annoncer('achatTermine', ordre, idUtilisateur, {
        montant: montantCrypto,
        unite: await lireSymbole(ordre),
      });
    } else {
      this.operations.annoncer('venteTerminee', ordre, idUtilisateur, { montant: montantFiat ?? '0', unite: DEVISE_ORDRES });
    }
  }

  private async finirAchat(achat: Operation, { idTransaction, txid }: ValidationOrdre, transaction: Transaction) {
    const { idOperation, idCryptoReseau, codeDevise } = achat;
    const detail = await DetailAchat.findByPk(idOperation, { transaction, rejectOnEmpty: true });
    const { idCompteMarchand, versPortefeuilleInterne: versPortefeuille } = detail;
    const paiement = idTransaction ?? detail.idTransactionMobileMoney;
    if (!paiement) throw refuserChamp('idTransaction', "Identifiant du paiement reçu attendu");
    if (!versPortefeuille && !txid) throw refuserChamp('txid', "TXID de l'envoi des cryptos attendu");
    await exigerPaiementInedit(this.sequelize, 'paiementRecu', paiement, idCompteMarchand, transaction);
    if (!versPortefeuille && txid && idCryptoReseau) {
      await exigerTxidInedit(this.sequelize, txid, idCryptoReseau, transaction);
    }
    await detail.update(
      { idTransactionMobileMoney: paiement, txidEnvoi: versPortefeuille ? null : txid },
      { transaction },
    );
    return mouvementAchat({ ...valeursDe(achat), codeDevise: codeDevise ?? DEVISE_ORDRES, idCompteMarchand, versPortefeuille });
  }

  private async finirVente(vente: Operation, { idTransaction, txid }: ValidationOrdre, transaction: Transaction) {
    const { idOperation, idCryptoReseau, codeDevise, montantFiat } = vente;
    const detail = await DetailVente.findByPk(idOperation, { transaction, rejectOnEmpty: true });
    const { depuisPortefeuilleInterne: depuisPortefeuille } = detail;
    const reception = txid ?? detail.txidReception;
    if (!idTransaction) throw refuserChamp('idTransaction', 'Identifiant du paiement effectué attendu');
    if (!depuisPortefeuille && !reception) throw refuserChamp('txid', 'TXID de la réception des cryptos attendu');
    const { idOperateurPays } = await CompteMobileMoney.findByPk(detail.idCompteMobileMoney, {
      transaction,
      rejectOnEmpty: true,
    });
    const compteMarchand = await trouverCompteMarchand(idOperateurPays, transaction);
    if (!compteMarchand) {
      throw new ErreurMetier(409, 'OPERATEUR_INDISPONIBLE', "Aucun compte marchand n'est en service chez cet opérateur.");
    }
    const { idCompteMarchand } = compteMarchand;
    await exigerPaiementInedit(this.sequelize, 'paiementEffectue', idTransaction, idCompteMarchand, transaction);
    if (!depuisPortefeuille && reception && idCryptoReseau) {
      await exigerTxidInedit(this.sequelize, reception, idCryptoReseau, transaction);
    }
    await detail.update(
      {
        idCompteMarchand,
        idTransactionPaiement: idTransaction,
        datePaiement: new Date(),
        ...(depuisPortefeuille ? {} : { txidReception: reception }),
      },
      { transaction },
    );
    return mouvementVente({
      ...valeursDe(vente),
      codeDevise: codeDevise ?? DEVISE_ORDRES,
      idCompteMarchand,
      montantPaye: montantFiat ?? '0',
      depuisPortefeuille,
    });
  }

  /** Ouvre l'ordre pour ce membre, puis applique l'action dans la même transaction. */
  private async traiter(
    reference: string,
    auteur: Auteur,
    action: (ordre: Operation, transaction: Transaction) => Promise<void>,
  ): Promise<Operation> {
    return this.sequelize.transaction(async (transaction) => {
      const ordre = await this.verrouiller(reference, transaction);
      await this.assigner(ordre, auteur, transaction);
      await action(ordre, transaction);
      return ordre;
    });
  }

  private async verrouiller(reference: string, transaction: Transaction): Promise<Operation> {
    const ordre = await this.operations.verrouiller(reference, { type: ['achat', 'vente'] }, transaction);
    if (!OUVERTS.includes(ordre.statut)) throw etapeRefusee();
    return ordre;
  }

  /** Un ordre n'a qu'un responsable : deux membres ne peuvent pas payer deux fois la même vente. */
  private async assigner(
    ordre: Operation,
    auteur: Auteur,
    transaction: Transaction,
    ancien: string | null = null,
  ): Promise<void> {
    const { idMembre } = auteur;
    if (ordre.idMembreAssigne === idMembre) return;
    if (ordre.idMembreAssigne) {
      throw new ErreurMetier(409, 'ORDRE_ASSIGNE', "Cet ordre est traité par un autre membre de l'équipe.");
    }
    await ordre.update({ idMembreAssigne: idMembre, dateAssignation: new Date() }, { transaction });
    if (ordre.statut === 'paiementDeclare') {
      await this.operations.changerStatut(ordre, 'enVerification', { auteur }, transaction);
    }
    await this.tracer(
      'ordre.prisEnCharge',
      ordre,
      auteur,
      { avant: { idMembreAssigne: ancien }, apres: { idMembreAssigne: idMembre } },
      transaction,
    );
  }

  private async noterConfirmations({ idOperation, idCryptoReseau }: Operation, sontAtteintes: boolean, transaction: Transaction) {
    const reseau = await CryptoReseau.findByPk(idCryptoReseau ?? '', { transaction });
    const confirmations = sontAtteintes ? (reseau?.confirmationsRequises ?? 0) : 0;
    await DetailVente.update({ confirmations }, { where: { idOperation }, transaction });
  }

  private tracer(
    action: string,
    { idOperation }: Operation,
    { idMembre, infos }: Auteur,
    { avant, apres, motif }: { avant?: Record<string, unknown>; apres?: Record<string, unknown>; motif?: string },
    transaction: Transaction,
  ) {
    return this.audit.enregistrer(
      { acteur: { type: 'membre', id: idMembre }, action, entite: 'operations', idEntite: idOperation, avant, apres, motif, infos },
      transaction,
    );
  }
}

const valeursDe = ({ idUtilisateur, idCrypto, montantCrypto, montantFrais, montantTotal }: Operation) => ({
  idUtilisateur,
  idCrypto,
  montantCrypto,
  montantFrais,
  montantTotal,
});

const lireSymbole = async ({ idCrypto }: Operation) =>
  (await Cryptomonnaie.findByPk(idCrypto, { rejectOnEmpty: true })).symbole;

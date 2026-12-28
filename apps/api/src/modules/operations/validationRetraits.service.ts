import type { Sequelize, Transaction } from 'sequelize';
import { DetailRetrait, type Operation } from '../../db/models';
import { soustraire } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import type { ServiceAudit } from '../audit/audit.service';
import type { Autorisations, ServicePermissions } from '../equipe/permissions.service';
import type { ServiceRegistre } from '../registre/registre.service';
import { ecrireMotif } from './motifs';
import { mouvementRetrait } from './mouvements';
import { etapeRefusee, type Auteur, type ServiceOperations } from './operations.service';
import type { Rejet } from './suivi.schema';
import { exigerTxidInedit } from './unicite';

/** Validation d'un retrait par deux membres différents, puis envoi des cryptos. */
export class ServiceValidationRetraits {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly operations: ServiceOperations,
    private readonly registre: ServiceRegistre,
    private readonly permissions: ServicePermissions,
    private readonly audit: ServiceAudit,
  ) {}

  async valider(reference: string, autorisations: Autorisations, auteur: Auteur): Promise<void> {
    await this.traiter(reference, 'enVerification', async (retrait, detail, transaction) => {
      const { idMembre } = auteur;
      if (!detail.idMembreValidation1) {
        this.permissions.verifier(autorisations, 'retraits.validerNiveau1', 'complet');
        await detail.update({ idMembreValidation1: idMembre, dateValidation1: new Date() }, { transaction });
        await this.tracer('retrait.premiereValidation', retrait, auteur, {}, transaction);
        return;
      }
      if (detail.idMembreValidation1 === idMembre) {
        throw new ErreurMetier(409, 'SECONDE_PERSONNE_REQUISE', 'La seconde validation revient à une autre personne.');
      }
      this.permissions.verifier(autorisations, 'retraits.validerNiveau2', 'complet');
      if (detail.exigeSuperAdmin) this.permissions.verifier(autorisations, 'retraits.validerSeuil', 'complet');
      await detail.update({ idMembreValidation2: idMembre, dateValidation2: new Date() }, { transaction });
      await this.operations.changerStatut(retrait, 'enTraitement', { auteur }, transaction);
      await this.tracer('retrait.secondeValidation', retrait, auteur, {}, transaction);
    });
  }

  /** Avant l'envoi seulement : les cryptos bloquées retournent sur le solde du client. */
  async rejeter(reference: string, rejet: Rejet, autorisations: Autorisations, auteur: Auteur): Promise<void> {
    const retrait = await this.traiter(reference, null, async (operation, _detail, transaction) => {
      const estSimple =
        operation.statut === 'enVerification' &&
        this.permissions.accorde(autorisations, 'retraits.validerNiveau1', 'complet');
      if (!estSimple) this.permissions.verifier(autorisations, 'retraits.validerNiveau2', 'complet');
      await this.operations.rejeter(operation, rejet, { auteur, estBloquee: true }, transaction);
      await this.tracer('retrait.rejete', operation, auteur, { apres: rejet, motif: ecrireMotif(rejet, 'fr') }, transaction);
    });
    await this.operations.annoncerRejet(retrait, rejet);
  }

  /** Les cryptos ont été envoyées : le retrait se termine et sort du registre. */
  async confirmerEnvoi(reference: string, txid: string, auteur: Auteur): Promise<void> {
    let adresse = '';
    const retrait = await this.traiter(reference, 'enTraitement', async (operation, detail, transaction) => {
      const { idOperation, idCryptoReseau } = operation;
      adresse = detail.adresseDestination;
      if (idCryptoReseau) await exigerTxidInedit(this.sequelize, txid, idCryptoReseau, transaction);
      await detail.update({ txid, dateDiffusion: new Date() }, { transaction });
      await this.registre.enregistrer(
        { libelle: `Retrait ${reference}`, idOperation, lignes: mouvementRetrait(operation) },
        transaction,
      );
      await this.operations.changerStatut(operation, 'termine', { auteur }, transaction);
      await this.tracer('retrait.envoye', operation, auteur, { apres: { txid } }, transaction);
    });
    const { idUtilisateur, montantTotal, montantFrais, uniteFrais } = retrait;
    this.operations.annoncer('retraitEnvoye', retrait, idUtilisateur, {
      montant: soustraire(montantTotal, montantFrais),
      unite: uniteFrais,
      adresse,
      txid,
    });
  }

  private traiter(
    reference: string,
    statut: 'enVerification' | 'enTraitement' | null,
    action: (retrait: Operation, detail: DetailRetrait, transaction: Transaction) => Promise<void>,
  ): Promise<Operation> {
    return this.sequelize.transaction(async (transaction) => {
      const retrait = await this.operations.verrouiller(reference, { type: 'retrait' }, transaction);
      if (statut && retrait.statut !== statut) throw etapeRefusee();
      const detail = await DetailRetrait.findByPk(retrait.idOperation, { transaction, rejectOnEmpty: true });
      await action(retrait, detail, transaction);
      return retrait;
    });
  }

  private tracer(
    action: string,
    { idOperation }: Operation,
    { idMembre, infos }: Auteur,
    suite: { apres?: Record<string, unknown>; motif?: string },
    transaction: Transaction,
  ) {
    return this.audit.enregistrer(
      { acteur: { type: 'membre', id: idMembre }, action, entite: 'operations', idEntite: idOperation, ...suite, infos },
      transaction,
    );
  }
}

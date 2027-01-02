import type { Sequelize, Transaction } from 'sequelize';
import { DetailEnvoi, Utilisateur, type Operation } from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceRegistre } from '../registre/registre.service';
import type { ServiceEchanges } from './echanges.service';
import { ecrireMotif } from './motifs';
import { mouvementEnvoi } from './mouvements';
import { etapeRefusee, type Auteur, type ServiceOperations } from './operations.service';
import type { Rejet } from './suivi.schema';

/** Décision sur un envoi bloqué parce qu'il dépasse le seuil de contrôle. */
export class ServiceControleEnvois {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly operations: ServiceOperations,
    private readonly echanges: ServiceEchanges,
    private readonly registre: ServiceRegistre,
    private readonly audit: ServiceAudit,
  ) {}

  async debloquer(reference: string, auteur: Auteur): Promise<void> {
    let idDestinataire = '';
    const envoi = await this.decider(reference, 'envoi.debloque', {}, auteur, async (operation, detail, transaction) => {
      idDestinataire = detail.idUtilisateurDestinataire;
      const destinataire = await Utilisateur.findByPk(idDestinataire, { transaction, rejectOnEmpty: true });
      if (destinataire.statut !== 'actif') {
        throw new ErreurMetier(409, 'DESTINATAIRE_INACTIF', "Le compte du destinataire n'est plus actif.");
      }
      const { idOperation, idUtilisateur, idCrypto, montantCrypto, montantFrais, montantTotal } = operation;
      const lignes = mouvementEnvoi({
        idUtilisateur,
        idCrypto,
        idDestinataire,
        montantCrypto,
        montantFrais,
        montantTotal,
        estBloque: true,
      });
      await this.registre.enregistrer({ libelle: `Envoi ${reference}`, idOperation, lignes }, transaction);
      await this.operations.changerStatut(operation, 'termine', { auteur }, transaction);
    });
    await this.echanges.annoncerReception(envoi, idDestinataire);
    this.operations.annoncer('envoiTermine', envoi, envoi.idUtilisateur, {
      montant: envoi.montantCrypto,
      unite: envoi.uniteFrais,
    });
  }

  async refuser(reference: string, rejet: Rejet, auteur: Auteur): Promise<void> {
    const suite = { apres: rejet, motif: ecrireMotif(rejet, 'fr') };
    const envoi = await this.decider(reference, 'envoi.refuse', suite, auteur, (operation, _detail, transaction) =>
      this.operations.rejeter(operation, rejet, { auteur, estBloquee: true }, transaction),
    );
    await this.operations.annoncerRejet(envoi, rejet);
  }

  private decider(
    reference: string,
    action: string,
    suite: { apres?: Record<string, unknown>; motif?: string },
    auteur: Auteur,
    appliquer: (envoi: Operation, detail: DetailEnvoi, transaction: Transaction) => Promise<void>,
  ): Promise<Operation> {
    const { idMembre, infos } = auteur;
    return this.sequelize.transaction(async (transaction) => {
      const envoi = await this.operations.verrouiller(reference, { type: 'envoi' }, transaction);
      if (envoi.statut !== 'enVerification') throw etapeRefusee();
      const { idOperation } = envoi;
      const detail = await DetailEnvoi.findByPk(idOperation, { transaction, rejectOnEmpty: true });
      await appliquer(envoi, detail, transaction);
      await detail.update({ idMembreControle: idMembre }, { transaction });
      await this.audit.enregistrer(
        { acteur: { type: 'membre', id: idMembre }, action, entite: 'operations', idEntite: idOperation, ...suite, infos },
        transaction,
      );
      return envoi;
    });
  }
}

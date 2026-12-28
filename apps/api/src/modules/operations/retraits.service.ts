import { Op, type Sequelize, type Transaction } from 'sequelize';
import { DetailRetrait, Operation, Utilisateur } from '../../db/models';
import { additionner, diviser, estSuperieur, multiplier, tronquer } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import { transactionTracee } from '../../lib/transaction';
import { refuserCode, type CodeEmis, type ServiceCodes } from '../auth/codes.service';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { ServiceRegistre } from '../registre/registre.service';
import { ilYAUnJour, lireCodePays, lireNiveau, plafondDepasse } from './plafonds';
import { CRYPTO_REFERENCE, exigerAttendu, type Devis, type ServiceCotations } from './cotations.service';
import type { DemandeRetrait } from './creation.schema';
import { bloquer } from './mouvements';
import { etapeRefusee, type Demandeur, type ServiceOperations } from './operations.service';

/** Retraits, côté client : demande, code reçu par email, puis passage à l'équipe. */
export class ServiceRetraits {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly operations: ServiceOperations,
    private readonly cotations: ServiceCotations,
    private readonly configuration: ServiceConfiguration,
    private readonly registre: ServiceRegistre,
    private readonly codes: ServiceCodes,
  ) {}

  /** Le montant est bloqué dès la demande : il ne peut pas être dépensé pendant la vérification. */
  async demander(demandeur: Demandeur, demande: DemandeRetrait): Promise<string> {
    const { symbole, montantCrypto, reseau, adresse, attendu } = demande;
    let code: string | undefined;
    const { operation, estNouvelle } = await this.operations.creer(demandeur, 'retrait', montantCrypto, async (utilisateur) => {
      const pays = await lireCodePays(utilisateur);
      const [identiteObligatoire, codeObligatoire, seuil] = await Promise.all([
        this.configuration.lire('retraits.identiteObligatoire', { pays }),
        this.configuration.lire('retraits.codeConfirmation', { pays }),
        this.configuration.lire('retraits.seuilSuperAdmin', { pays }),
      ]);
      if (identiteObligatoire && utilisateur.niveauVerification === 0) {
        throw new ErreurMetier(403, 'IDENTITE_REQUISE', "Vérifiez votre identité avant de retirer des cryptos.");
      }
      const devis = await this.cotations.coter({ type: 'retrait', symbole, reseau, montant: montantCrypto }, pays);
      exigerAttendu(devis, attendu);
      if (devis.reseau) await this.cotations.exigerAdresse(devis.reseau, adresse, 'adresse');
      return {
        devis,
        enregistrer: async ({ operation: retrait, client, transaction }) => {
          const { idOperation, reference } = retrait;
          await this.exigerPlafond(client, retrait, devis, transaction);
          await DetailRetrait.create(
            {
              idOperation,
              adresseDestination: adresse,
              exigeSuperAdmin: estSuperieur(devis.valeurReference, seuil),
            },
            { transaction },
          );
          await this.registre.enregistrer(
            { libelle: `Retrait ${reference}`, idOperation, lignes: bloquer(retrait, montantCrypto) },
            transaction,
          );
          if (codeObligatoire) code = (await this.emettreCode(client, retrait, transaction)).code;
          else await this.operations.changerStatut(retrait, 'enVerification', { auteur: 'systeme' }, transaction);
        },
      };
    });
    if (estNouvelle && code) this.envoyerCode(operation, adresse, code);
    return operation.reference;
  }

  async renvoyerCode(idUtilisateur: string, reference: string) {
    const { retrait, adresse, emission } = await this.sequelize.transaction(async (transaction) => {
      const { client, retrait } = await this.verrouillerDemande(idUtilisateur, reference, transaction);
      const detail = await DetailRetrait.findByPk(retrait.idOperation, { transaction, rejectOnEmpty: true });
      const emission = await this.emettreCode(client, retrait, transaction);
      return { retrait, adresse: detail.adresseDestination, emission };
    });
    if (emission.code) this.envoyerCode(retrait, adresse, emission.code);
    const { secondesAvantRenvoi, dateExpiration } = emission;
    return { secondesAvantRenvoi, dateExpiration };
  }

  async confirmer(idUtilisateur: string, reference: string, code: string): Promise<void> {
    await transactionTracee(this.sequelize, async (transaction) => {
      const { retrait } = await this.verrouillerDemande(idUtilisateur, reference, transaction);
      const refus = refuserCode(
        await this.codes.verifier({ type: 'client', id: idUtilisateur }, 'retrait', code, transaction, {
          referenceCible: reference,
        }),
      );
      if (refus) return refus;
      await DetailRetrait.update(
        { dateConfirmationCode: new Date() },
        { where: { idOperation: retrait.idOperation }, transaction },
      );
      await this.operations.changerStatut(retrait, 'enVerification', { auteur: 'client' }, transaction);
      return null;
    });
  }

  private async verrouillerDemande(idUtilisateur: string, reference: string, transaction: Transaction) {
    const client = await Utilisateur.findByPk(idUtilisateur, {
      transaction,
      lock: transaction.LOCK.UPDATE,
      rejectOnEmpty: true,
    });
    const retrait = await this.operations.verrouiller(reference, { idUtilisateur, type: 'retrait' }, transaction);
    if (retrait.statut !== 'initie') throw etapeRefusee();
    return { client, retrait };
  }

  /** La demande expire avec son dernier code. */
  private async emettreCode(client: Utilisateur, retrait: Operation, transaction: Transaction): Promise<CodeEmis> {
    const emission = await this.codes.emettre(
      { type: 'client', id: client.idUtilisateur },
      'retrait',
      client.email,
      transaction,
      { renvoiDemande: true, referenceCible: retrait.reference },
    );
    await retrait.update({ dateExpiration: emission.dateExpiration }, { transaction });
    return emission;
  }

  private envoyerCode(retrait: Operation, adresse: string, code: string): void {
    const { idUtilisateur, montantCrypto, uniteFrais } = retrait;
    this.operations.annoncer('codeRetrait', retrait, idUtilisateur, {
      montant: montantCrypto,
      unite: uniteFrais,
      adresse,
      code,
    });
  }

  /** Le client est verrouillé : deux retraits simultanés ne dépassent pas le plafond. */
  private async exigerPlafond(client: Utilisateur, retrait: Operation, devis: Devis, transaction: Transaction) {
    const { plafondRetraitJourUsdt: plafond } = await lireNiveau(client, transaction);
    const retraits = await Operation.findAll({
      attributes: ['montantCrypto', 'coursApplique'],
      where: {
        idUtilisateur: client.idUtilisateur,
        type: 'retrait',
        statut: { [Op.notIn]: ['annule', 'echoue'] },
        dateCreation: { [Op.gt]: ilYAUnJour() },
        idOperation: { [Op.ne]: retrait.idOperation },
      },
      transaction,
    });
    // Le rapport entre la valeur en USDT et la valeur en USD du retrait demandé sert à convertir les précédents.
    const valeurUsd = multiplier(devis.montantCrypto, devis.coursApplique);
    const enReference = (usd: string) => tronquer(diviser(multiplier(usd, devis.valeurReference), valeurUsd), 6);
    const utilise = enReference(
      additionner(...retraits.map((r) => multiplier(r.montantCrypto, r.coursApplique ?? '0'))),
    );
    if (estSuperieur(additionner(utilise, devis.valeurReference), plafond)) {
      throw plafondDepasse(plafond, utilise, CRYPTO_REFERENCE);
    }
  }
}

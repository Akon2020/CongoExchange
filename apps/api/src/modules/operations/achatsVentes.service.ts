import { Op, type Sequelize, type Transaction } from 'sequelize';
import {
  AdresseReserve,
  ControleOperation,
  DetailAchat,
  DetailVente,
  OperateurMobileMoney,
  Operation,
  type Utilisateur,
} from '../../db/models';
import { additionner, estSuperieur } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import { exigerImage } from '../../lib/images';
import type { ServiceComptesMobileMoney } from '../comptesMobileMoney/comptesMobileMoney.service';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { ServiceFichiers } from '../fichiers/fichiers.service';
import type { ServiceRegistre } from '../registre/registre.service';
import { DEVISE_ORDRES } from './calculs';
import { controlesAchat, controlesVente, type Controle } from './controles';
import { exigerAttendu, exigerLimites, type ServiceCotations } from './cotations.service';
import type { DemandeAchat, DemandeVente, PaiementDeclare } from './creation.schema';
import { bloquer } from './mouvements';
import { ilYAUnJour, JOUR_MS, lireCodePays, lireNiveau, MINUTE_MS, plafondDepasse } from './plafonds';
import { etapeRefusee, type Demandeur, type ServiceOperations } from './operations.service';

const dansMinutes = (minutes: number) => new Date(Date.now() + minutes * MINUTE_MS);

/** Ordres payés ou reçus par Mobile Money, côté client. L'équipe les vérifie ensuite. */
export class ServiceAchatsVentes {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly operations: ServiceOperations,
    private readonly cotations: ServiceCotations,
    private readonly comptes: ServiceComptesMobileMoney,
    private readonly configuration: ServiceConfiguration,
    private readonly registre: ServiceRegistre,
    private readonly fichiers: ServiceFichiers,
  ) {}

  async acheter(demandeur: Demandeur, demande: DemandeAchat): Promise<string> {
    const { symbole, montantFiat, idCompteMobileMoney, adresseReception, reseau: codeReseau, attendu } = demande;
    const { operation } = await this.operations.creer(demandeur, 'achat', montantFiat, async (utilisateur) => {
      const pays = await lireCodePays(utilisateur);
      const devis = await this.cotations.coter({ type: 'achat', symbole, montant: montantFiat }, pays);
      exigerAttendu(devis, attendu);
      const { operateurPays, compteMarchand } = await this.comptes.preparerOrdre(
        utilisateur.idUtilisateur,
        idCompteMobileMoney,
      );
      const { montantMinimum, montantMaximum } = operateurPays;
      exigerLimites(montantFiat, montantMinimum, montantMaximum, DEVISE_ORDRES);
      if (adresseReception) {
        devis.reseau = await this.cotations.trouverReseau(devis.crypto, codeReseau);
        await this.cotations.exigerAdresse(devis.reseau, adresseReception, 'adresseReception');
      }
      const operateur = await OperateurMobileMoney.findByPk(operateurPays.idOperateur, { rejectOnEmpty: true });
      const [delaiPaiement, validiteCours] = await Promise.all([
        this.configuration.lire('ordres.delaiPaiementMinutes', { pays }),
        this.configuration.lire('cours.dureeValiditeMinutes', { pays }),
      ]);
      return {
        devis,
        // Le cours n'est garanti que pendant sa validité : l'ordre ne peut pas lui survivre.
        dateExpiration: dansMinutes(Math.min(delaiPaiement, validiteCours)),
        enregistrer: async ({ operation: achat, client, transaction }) => {
          await this.exigerPlafondAchat(client, achat, transaction);
          await DetailAchat.create(
            {
              idOperation: achat.idOperation,
              idCompteMobileMoney,
              idCompteMarchand: compteMarchand.idCompteMarchand,
              versPortefeuilleInterne: !adresseReception,
              adresseReception: adresseReception ?? null,
            },
            { transaction },
          );
          const controles = controlesAchat({
            operateur: operateur.nom,
            montantTotal: devis.montantTotal,
            codeDevise: DEVISE_ORDRES,
            reseau: devis.reseau?.reseau.code ?? null,
          });
          await ajouterControles(achat.idOperation, controles, transaction);
          await this.operations.changerStatut(achat, 'enAttentePaiement', { auteur: 'systeme' }, transaction);
        },
      };
    });
    return operation.reference;
  }

  async vendre(demandeur: Demandeur, demande: DemandeVente): Promise<string> {
    const { symbole, montantCrypto, idCompteMobileMoney, depuisPortefeuille, reseau: codeReseau, attendu } = demande;
    const { operation } = await this.operations.creer(demandeur, 'vente', montantCrypto, async (utilisateur) => {
      const pays = await lireCodePays(utilisateur);
      const devis = await this.cotations.coter({ type: 'vente', symbole, montant: montantCrypto }, pays);
      exigerAttendu(devis, attendu);
      const { idUtilisateur } = utilisateur;
      const { operateurPays } = await this.comptes.preparerOrdre(idUtilisateur, idCompteMobileMoney);
      const { montantMinimum, montantMaximum } = operateurPays;
      exigerLimites(devis.montantRecu, montantMinimum, montantMaximum, DEVISE_ORDRES);
      const adresse = depuisPortefeuille ? null : await this.choisirAdresse(devis, codeReseau);
      const dateExpiration = adresse
        ? dansMinutes(await this.configuration.lire('ordres.validiteAdresseMinutes', { pays }))
        : undefined;
      return {
        devis,
        dateExpiration,
        enregistrer: async ({ operation: vente, transaction }) => {
          const { idOperation, reference } = vente;
          await DetailVente.create(
            {
              idOperation,
              idCompteMobileMoney,
              depuisPortefeuilleInterne: depuisPortefeuille,
              adresseEnvoi: adresse,
              dateExpirationAdresse: dateExpiration ?? null,
            },
            { transaction },
          );
          const controles = controlesVente({
            montantCrypto,
            symbole,
            reseau: devis.reseau?.reseau.nom ?? '',
            confirmationsRequises: devis.reseau?.cryptoReseau.confirmationsRequises ?? null,
          });
          await ajouterControles(idOperation, controles, transaction);
          if (depuisPortefeuille) {
            await this.registre.enregistrer(
              { libelle: `Vente ${reference}`, idOperation, lignes: bloquer(vente, montantCrypto) },
              transaction,
            );
          }
          const statut = depuisPortefeuille ? 'enVerification' : 'enAttentePaiement';
          await this.operations.changerStatut(vente, statut, { auteur: 'systeme' }, transaction);
        },
      };
    });
    return operation.reference;
  }

  /** « J'ai payé » ou « J'ai envoyé ». Le client peut compléter sa déclaration tant que l'équipe n'a pas décidé. */
  async declarer(idUtilisateur: string, reference: string, { idTransaction, txid }: PaiementDeclare): Promise<void> {
    const declaree = await this.sequelize.transaction(async (transaction) => {
      const operation = await this.operations.verrouiller(reference, { idUtilisateur, type: ['achat', 'vente'] }, transaction);
      const { idOperation, type, statut, dateExpiration } = operation;
      const estPremiere = statut === 'enAttentePaiement';
      if (!estPremiere && statut !== 'paiementDeclare' && statut !== 'enVerification') throw etapeRefusee();
      if (estPremiere && dateExpiration && dateExpiration.getTime() <= Date.now()) {
        throw new ErreurMetier(409, 'OPERATION_EXPIREE', 'Le délai de paiement est dépassé.');
      }
      if (type === 'achat') {
        await DetailAchat.update(
          {
            ...(idTransaction ? { idTransactionMobileMoney: idTransaction } : {}),
            ...(estPremiere ? { dateDeclarationPaiement: new Date() } : {}),
          },
          { where: { idOperation }, transaction },
        );
      } else {
        const vente = await DetailVente.findByPk(idOperation, { transaction, rejectOnEmpty: true });
        if (vente.depuisPortefeuilleInterne) throw etapeRefusee();
        if (txid) await vente.update({ txidReception: txid }, { transaction });
      }
      if (estPremiere) await this.operations.changerStatut(operation, 'paiementDeclare', { auteur: 'client' }, transaction);
      return { operation, estPremiere };
    });
    const { operation, estPremiere } = declaree;
    if (estPremiere && operation.type === 'achat') {
      this.operations.annoncer('paiementEnVerification', operation, idUtilisateur, {
        montant: operation.montantCrypto,
        unite: operation.uniteFrais,
      });
    }
  }

  /** Capture du paiement. Elle remplace la précédente. */
  async joindrePreuve(idUtilisateur: string, reference: string, corps: unknown): Promise<void> {
    // Une opération étrangère ou terminée est refusée avant d'écrire le fichier.
    await this.sequelize.transaction((transaction) => this.exigerAchatOuvert(idUtilisateur, reference, transaction));
    const { idFichier } = await enregistrerPreuve(this.fichiers, { idUtilisateur }, corps);
    await this.sequelize.transaction(async (transaction) => {
      const { idOperation } = await this.exigerAchatOuvert(idUtilisateur, reference, transaction);
      const achat = await DetailAchat.findByPk(idOperation, { transaction, rejectOnEmpty: true });
      const { idFichierPreuve: ancienne } = achat;
      await achat.update({ idFichierPreuve: idFichier }, { transaction });
      await this.fichiers.conserver([idFichier], transaction);
      if (ancienne) await this.fichiers.abandonner(ancienne, transaction);
    });
  }

  private async exigerAchatOuvert(idUtilisateur: string, reference: string, transaction: Transaction) {
    const operation = await this.operations.verrouiller(reference, { idUtilisateur, type: 'achat' }, transaction);
    if (!['enAttentePaiement', 'paiementDeclare', 'enVerification'].includes(operation.statut)) throw etapeRefusee();
    return operation;
  }

  /** Le client est verrouillé : deux achats simultanés ne dépassent pas le plafond. L'ordre créé est déjà compté. */
  private async exigerPlafondAchat(client: Utilisateur, achat: Operation, transaction: Transaction): Promise<void> {
    const { plafondAchatJourUsd: plafond } = await lireNiveau(client, transaction);
    const ordres = await Operation.findAll({
      attributes: ['montantFiat'],
      where: {
        idUtilisateur: client.idUtilisateur,
        type: 'achat',
        statut: { [Op.notIn]: ['annule', 'echoue'] },
        dateCreation: { [Op.gt]: ilYAUnJour() },
        idOperation: { [Op.ne]: achat.idOperation },
      },
      transaction,
    });
    const utilise = additionner(...ordres.map(({ montantFiat }) => montantFiat ?? '0'));
    if (estSuperieur(additionner(utilise, achat.montantFiat ?? '0'), plafond)) {
      throw plafondDepasse(plafond, utilise, DEVISE_ORDRES);
    }
  }

  /** Adresse de réserve en service, où le client envoie ses cryptos. */
  private async choisirAdresse(devis: Awaited<ReturnType<ServiceCotations['coter']>>, codeReseau: string | undefined) {
    devis.reseau = await this.cotations.trouverReseau(devis.crypto, codeReseau);
    const { idCryptoReseau } = devis.reseau.cryptoReseau;
    const reserve = await AdresseReserve.findOne({ where: { idCryptoReseau, estActive: true } });
    if (!reserve) {
      throw new ErreurMetier(409, 'ADRESSE_INDISPONIBLE', "Aucune adresse de réception n'est disponible sur ce réseau.");
    }
    return reserve.adresse;
  }
}

async function ajouterControles(idOperation: string, controles: Controle[], transaction: Transaction): Promise<void> {
  await ControleOperation.bulkCreate(
    controles.map((controle) => ({ ...controle, idOperation })),
    { transaction },
  );
}

/** Enregistre une capture. Sans suite, elle est effacée après un jour. */
export async function enregistrerPreuve(
  fichiers: ServiceFichiers,
  auteur: { idUtilisateur: string } | { idMembre: string },
  corps: unknown,
) {
  return fichiers.enregistrer({
    ...auteur,
    ...exigerImage(corps),
    categorie: 'preuvePaiement',
    dateSuppressionPrevue: new Date(Date.now() + JOUR_MS),
  });
}

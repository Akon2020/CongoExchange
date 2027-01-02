import { randomInt } from 'node:crypto';
import { Op, type InferCreationAttributes, type Sequelize, type Transaction } from 'sequelize';
import {
  Cryptomonnaie,
  EtapeOperation,
  Operation,
  Utilisateur,
  type StatutOperation,
  type TypeOperation,
} from '../../db/models';
import { sontEgaux } from '../../lib/argent';
import { ErreurMetier } from '../../lib/erreurs';
import type { Journal } from '../../lib/journal';
import type { InfosRequete } from '../../lib/requete';
import type { TachesDeFond } from '../../lib/tachesDeFond';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { CodeEvenement } from '../notifications/evenements';
import type { Messagerie } from '../notifications/messagerie';
import type { ServiceNotifications } from '../notifications/notifications.service';
import type { ServiceRegistre } from '../registre/registre.service';
import { ecrireNombre } from './affichage';
import type { Devis } from './cotations.service';
import { DEVISE_ORDRES } from './calculs';
import { ecrireMotif } from './motifs';
import { debloquer } from './mouvements';
import type { Rejet } from './suivi.schema';
import { estFinal, estTransitionPermise } from './transitions';

export interface Demandeur {
  idUtilisateur: string;
  /** En-tête Idempotency-Key : la même demande envoyée deux fois ne crée qu'une opération. */
  cle: string;
  infos: InfosRequete;
}

export interface Auteur {
  idMembre: string;
  infos: InfosRequete;
}

interface Contexte {
  operation: Operation;
  client: Utilisateur;
  transaction: Transaction;
}

interface Preparation {
  devis: Devis;
  dateExpiration?: Date;
  /** Dernières vérifications, détail, registre et premier statut. Le client est déjà verrouillé. */
  enregistrer: (contexte: Contexte) => Promise<void>;
}

interface Changement {
  auteur: 'client' | 'systeme' | { idMembre: string };
  commentaire?: string;
  motifEchec?: string;
}

const MOTIFS_EXPIRATION: Partial<Record<TypeOperation, string>> = {
  achat: 'Non payé',
  vente: 'Cryptos non envoyées',
  retrait: 'Code non confirmé',
};
const TAILLE_LOT = 200;
const ESSAIS_REFERENCE = 20;

export const operationIntrouvable = () =>
  new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette opération est introuvable.');
export const etapeRefusee = () =>
  new ErreurMetier(409, 'STATUT_INCOMPATIBLE', "L'état de cette opération ne permet pas cette action.");

/** Ce que toutes les opérations partagent : création sans doublon, changements de statut, expiration, emails. */
export class ServiceOperations {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly configuration: ServiceConfiguration,
    private readonly registre: ServiceRegistre,
    private readonly messagerie: Messagerie,
    private readonly notifications: ServiceNotifications,
    private readonly taches: TachesDeFond,
    private readonly journal: Journal,
  ) {}

  /** Crée l'opération, ou renvoie celle que la même clé a déjà créée. */
  async creer(
    { idUtilisateur, cle, infos }: Demandeur,
    type: TypeOperation,
    montant: string,
    preparer: (client: Utilisateur) => Promise<Preparation>,
  ): Promise<{ operation: Operation; estNouvelle: boolean }> {
    const retrouver = async (transaction?: Transaction) => {
      const operation = await Operation.findOne({ where: { idUtilisateur, cleIdempotence: cle }, transaction });
      if (!operation) return null;
      const montantInitial = type === 'achat' ? (operation.montantFiat ?? '0') : operation.montantCrypto;
      if (operation.type !== type || !sontEgaux(montantInitial, montant)) {
        throw new ErreurMetier(409, 'IDEMPOTENCE_CONFLIT', 'Cette clé a déjà servi pour une autre opération.');
      }
      return { operation, estNouvelle: false };
    };
    const existante = await retrouver();
    if (existante) return existante;
    if (await this.configuration.lire('maintenance.active')) {
      throw new ErreurMetier(503, 'MAINTENANCE', 'Les opérations sont suspendues pendant la maintenance.');
    }
    // Lectures et calculs d'abord : la transaction ne dure que le temps des écritures.
    const { devis, dateExpiration, enregistrer } = await preparer(
      await Utilisateur.findByPk(idUtilisateur, { rejectOnEmpty: true }),
    );
    return this.sequelize.transaction(async (transaction) => {
      const client = await Utilisateur.findByPk(idUtilisateur, {
        transaction,
        lock: transaction.LOCK.UPDATE,
        rejectOnEmpty: true,
      });
      const doublon = await retrouver(transaction);
      if (doublon) return doublon;
      if (client.statut !== 'actif') {
        throw new ErreurMetier(403, 'COMPTE_SUSPENDU', 'Votre compte ne permet pas cette opération.');
      }
      const operation = await Operation.create(
        {
          reference: await this.nouvelleReference(transaction),
          idUtilisateur,
          type,
          ...valeursDe(devis),
          cleIdempotence: cle,
          plateforme: infos.plateforme,
          adresseIp: infos.adresseIp,
          dateExpiration: dateExpiration ?? null,
        },
        { transaction },
      );
      await EtapeOperation.create(
        { idOperation: operation.idOperation, statutNouveau: 'initie', auteur: 'client' },
        { transaction },
      );
      await enregistrer({ operation, client, transaction });
      return { operation, estNouvelle: true };
    });
  }

  /** Lit et verrouille une opération. Celle d'un autre client est introuvable. */
  async verrouiller(
    reference: string,
    filtre: { idUtilisateur?: string; type?: TypeOperation | TypeOperation[] },
    transaction: Transaction,
  ): Promise<Operation> {
    const operation = await Operation.findOne({
      where: { reference, ...filtre },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!operation) throw operationIntrouvable();
    return operation;
  }

  async changerStatut(
    operation: Operation,
    statut: StatutOperation,
    { auteur, commentaire, motifEchec }: Changement,
    transaction: Transaction,
  ): Promise<void> {
    const { idOperation, type, statut: statutPrecedent } = operation;
    if (!estTransitionPermise(type, statutPrecedent, statut)) throw etapeRefusee();
    await operation.update(
      { statut, ...(motifEchec ? { motifEchec } : {}), ...(estFinal(statut) ? { dateFin: new Date() } : {}) },
      { transaction },
    );
    await this.ajouterEtape(idOperation, statutPrecedent, statut, { auteur, commentaire }, transaction);
  }

  /** Précision ajoutée à la frise, sans changer de statut. */
  async commenter({ idOperation, statut }: Operation, changement: Changement, transaction: Transaction): Promise<void> {
    await this.ajouterEtape(idOperation, statut, statut, changement, transaction);
  }

  /** Annule une opération qui attend le client, et lui rend ce qui était bloqué. */
  async annuler(
    operation: Operation,
    { auteur, motif }: { auteur: 'client' | 'systeme'; motif: string },
    transaction: Transaction,
  ): Promise<void> {
    await this.changerStatut(operation, 'annule', { auteur, motifEchec: motif }, transaction);
    if (operation.type === 'retrait') await this.rendre(operation, transaction);
  }

  /** Remet sur le solde disponible le montant bloqué par une opération. */
  async rendre(operation: Operation, transaction: Transaction): Promise<void> {
    const { idOperation, reference, montantTotal } = operation;
    await this.registre.enregistrer(
      { libelle: `Déblocage ${reference}`, idOperation, lignes: debloquer(operation, montantTotal) },
      transaction,
    );
  }

  /** Refus par l'équipe. Le montant bloqué, s'il y en a un, retourne au client. */
  async rejeter(
    operation: Operation,
    rejet: Rejet,
    { auteur, estBloquee }: { auteur: Auteur; estBloquee: boolean },
    transaction: Transaction,
  ): Promise<void> {
    await this.changerStatut(operation, 'echoue', { auteur, motifEchec: ecrireMotif(rejet, 'fr') }, transaction);
    if (estBloquee) await this.rendre(operation, transaction);
  }

  async annoncerRejet(operation: Operation, rejet: Rejet): Promise<void> {
    const { idUtilisateur, idCrypto, montantCrypto } = operation;
    const { langue } = await Utilisateur.findByPk(idUtilisateur, { rejectOnEmpty: true });
    const { symbole } = await Cryptomonnaie.findByPk(idCrypto, { rejectOnEmpty: true });
    this.annoncer('operationRejetee', operation, idUtilisateur, {
      montant: montantCrypto,
      unite: symbole,
      motif: ecrireMotif(rejet, langue === 'en' ? 'en' : 'fr'),
    });
  }

  async annulerParClient(idUtilisateur: string, reference: string): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      const operation = await this.verrouiller(reference, { idUtilisateur }, transaction);
      await this.annuler(operation, { auteur: 'client', motif: 'Annulé par le client' }, transaction);
    });
  }

  /** Annule les opérations restées sans réponse du client après leur délai. */
  async expirer(): Promise<void> {
    const condition = () => ({
      statut: ['initie', 'enAttentePaiement'] as StatutOperation[],
      dateExpiration: { [Op.lte]: new Date() },
    });
    let echecs = 0;
    for (let dernier = '0'; ; ) {
      const lot = await Operation.findAll({
        attributes: ['idOperation'],
        where: { ...condition(), idOperation: { [Op.gt]: dernier } },
        order: [['idOperation', 'ASC']],
        limit: TAILLE_LOT,
      });
      for (const { idOperation } of lot) {
        try {
          const expiree = await this.sequelize.transaction(async (transaction) => {
            // La condition est revérifiée sous verrou : le client a pu payer entre-temps.
            const operation = await Operation.findOne({
              where: { ...condition(), idOperation },
              transaction,
              lock: transaction.LOCK.UPDATE,
            });
            if (!operation) return null;
            const motif = MOTIFS_EXPIRATION[operation.type] ?? 'Délai dépassé';
            await this.annuler(operation, { auteur: 'systeme', motif }, transaction);
            return operation;
          });
          if (expiree) {
            const { idUtilisateur, idCrypto, montantCrypto } = expiree;
            const { symbole } = await Cryptomonnaie.findByPk(idCrypto, { rejectOnEmpty: true });
            this.annoncer('operationExpiree', expiree, idUtilisateur, { montant: montantCrypto, unite: symbole });
          }
        } catch (erreur) {
          // Une opération en défaut ne bloque pas l'expiration des autres.
          echecs += 1;
          this.journal.error({ err: erreur, idOperation }, "échec de l'expiration d'une opération");
        }
      }
      if (lot.length < TAILLE_LOT) break;
      dernier = lot.at(-1)?.idOperation ?? dernier;
    }
    if (echecs > 0) throw new Error(`${echecs} opérations n'ont pas pu être annulées`);
  }

  /** Prévient un client selon ses préférences, sans retarder la réponse. */
  annoncer(
    code: CodeEvenement,
    operation: Operation,
    idUtilisateur: string,
    { montant, unite, ...variables }: { montant: string; unite: string } & Record<string, string>,
  ): void {
    this.notifications.annoncer(code, idUtilisateur, {
      operation,
      variables: ({ langue }) => ({ ...variables, crypto: unite, montant: ecrireNombre(montant, unite, langue) }),
    });
  }

  /** Le code d'un retrait part toujours par email, quelles que soient les préférences. */
  envoyerCodeRetrait({ reference, idUtilisateur, montantCrypto, uniteFrais }: Operation, adresse: string, code: string): void {
    this.taches.lancer('codeRetrait', async () => {
      const { prenom, email, langue } = await Utilisateur.findByPk(idUtilisateur, { rejectOnEmpty: true });
      const montant = ecrireNombre(montantCrypto, uniteFrais, langue);
      await this.messagerie.envoyer({
        modele: 'codeRetrait',
        destinataire: email,
        langue,
        idUtilisateur,
        variables: { prenom, reference, crypto: uniteFrais, montant, adresse, code },
      });
    });
  }

  private async ajouterEtape(
    idOperation: string,
    statutPrecedent: StatutOperation,
    statutNouveau: StatutOperation,
    { auteur, commentaire }: Changement,
    transaction: Transaction,
  ): Promise<void> {
    const estMembre = typeof auteur === 'object';
    await EtapeOperation.create(
      {
        idOperation,
        statutPrecedent,
        statutNouveau,
        auteur: estMembre ? 'membre' : auteur,
        idMembre: estMembre ? auteur.idMembre : null,
        commentaire: commentaire ?? null,
      },
      { transaction },
    );
  }

  /** Référence courte et sans ordre : elle ne révèle pas le nombre d'opérations. Elle s'allonge quand il le faut. */
  private async nouvelleReference(transaction: Transaction): Promise<string> {
    for (let essai = 0; essai < ESSAIS_REFERENCE; essai += 1) {
      const longueur = 5 + Math.floor(essai / 4);
      const reference = `CE-${randomInt(10 ** (longueur - 1), 10 ** longueur)}`;
      if ((await Operation.count({ where: { reference }, transaction })) === 0) return reference;
    }
    throw new Error('Aucune référence libre pour une opération');
  }
}

function valeursDe(devis: Devis) {
  const { crypto, reseau, montantFiat } = devis;
  return {
    idCrypto: crypto.idCrypto,
    idCryptoReseau: reseau?.cryptoReseau.idCryptoReseau ?? null,
    montantCrypto: devis.montantCrypto,
    montantFiat,
    codeDevise: montantFiat && DEVISE_ORDRES,
    coursApplique: devis.coursApplique,
    pourcentageFrais: devis.pourcentageFrais,
    montantFrais: devis.montantFrais,
    uniteFrais: devis.uniteFrais,
    montantTotal: devis.montantTotal,
  } satisfies Partial<InferCreationAttributes<Operation>>;
}

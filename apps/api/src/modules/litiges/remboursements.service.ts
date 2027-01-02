import type { Sequelize, Transaction } from 'sequelize';
import { CompteMobileMoney, Cryptomonnaie, CryptoReseau, Remboursement, Reseau, type Litige } from '../../db/models';
import { estSuperieur, sontEgaux, tronquer } from '../../lib/argent';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import { trouverCompteMarchand } from '../comptesMobileMoney/comptesMobileMoney.service';
import type { ServiceNotifications } from '../notifications/notifications.service';
import { ecrireNombre } from '../operations/affichage';
import { DEVISE_ORDRES } from '../operations/calculs';
import { mouvementRemboursement } from '../operations/mouvements';
import { exigerPaiementInedit, exigerTxidInedit } from '../operations/unicite';
import type { ServiceRegistre } from '../registre/registre.service';
import { CONTROLES_LITIGE, type Execution, type PropositionRemboursement } from './litiges.schema';
import { clientRequis, etapeLitigeRefusee, type Auteur, type ServiceLitiges } from './litiges.service';

const DECIMALES_DEVISE = 2;

/** Remboursement d'un litige : proposé par le support, validé puis exécuté par une autre personne, à la Finance. */
export class ServiceRemboursements {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly litiges: ServiceLitiges,
    private readonly registre: ServiceRegistre,
    private readonly notifications: ServiceNotifications,
  ) {}

  async proposer(reference: string, proposition: PropositionRemboursement, auteur: Auteur): Promise<void> {
    const { montant, message, fraisOperateurACharge } = proposition;
    const statuts: Litige['statut'][] = ['aAnalyser', 'enAttenteClient'];
    await this.litiges.traiter(reference, statuts, auteur, async (litige, transaction) => {
      if (!litige.idUtilisateur) throw clientRequis();
      const manquants = CONTROLES_LITIGE.filter((controle) => !litige.controles?.[controle]);
      if (manquants.length > 0) {
        throw new ErreurMetier(422, 'CONTROLES_INCOMPLETS', 'Toutes les vérifications doivent être cochées.', {
          details: { controles: manquants },
        });
      }
      const { decimales, ...destination } = await this.trouverDestination(
        litige.idUtilisateur,
        proposition,
        transaction,
      );
      if (!sontEgaux(tronquer(montant, decimales), montant)) {
        throw refuserChamp('montant', `${decimales} décimales au plus`);
      }
      const { montantEnJeu, uniteMontant } = litige;
      if (montantEnJeu && uniteMontant === destination.unite && estSuperieur(montant, montantEnJeu)) {
        throw refuserChamp('montant', 'Le remboursement dépasse le montant en jeu');
      }
      await Remboursement.create(
        {
          idLitige: litige.idLitige,
          montant,
          ...destination,
          fraisOperateurACharge,
          idMembreProposant: auteur.idMembre,
        },
        { transaction },
      );
      await litige.update({ statut: 'remboursementPropose', decision: message }, { transaction });
      const apres = { montant, ...destination, fraisOperateurACharge };
      await this.litiges.tracer('remboursement.propose', litige, auteur, { apres }, transaction);
    });
  }

  async valider(reference: string, auteur: Auteur): Promise<void> {
    await this.decider(reference, 'propose', auteur, async (remboursement, litige, transaction) => {
      await remboursement.update(
        { statut: 'valide', idMembreValidateur: auteur.idMembre, dateValidation: new Date() },
        { transaction },
      );
      await this.litiges.tracer('remboursement.valide', litige, auteur, {}, transaction);
    });
  }

  /** Avant le paiement, même après la validation. Le litige revient à l'analyse. */
  async refuser(reference: string, motif: string, auteur: Auteur): Promise<void> {
    await this.decider(reference, ['propose', 'valide'], auteur, async (remboursement, litige, transaction) => {
      const { idMembre } = auteur;
      await remboursement.update(
        { statut: 'refuse', motifRefus: motif, idMembreValidateur: remboursement.idMembreValidateur ?? idMembre },
        { transaction },
      );
      await litige.update({ statut: 'aAnalyser', decision: null }, { transaction });
      await this.litiges.tracer('remboursement.refuse', litige, auteur, { motif }, transaction);
    });
  }

  /** Le client a été payé : le remboursement entre au registre, le litige se ferme. */
  async executer(reference: string, { idTransaction, txid }: Execution, auteur: Auteur): Promise<void> {
    const { litige, remboursement } = await this.decider(
      reference,
      'valide',
      auteur,
      async (ligne, dossier, transaction) => {
        const { idRemboursement, montant } = ligne;
        const maintenant = new Date();
        let fonds: Parameters<typeof mouvementRemboursement>[1];
        if (ligne.idCryptoReseau) {
          if (!txid) throw refuserChamp('txid', 'TXID attendu pour un envoi de cryptos');
          await exigerTxidInedit(this.sequelize, txid, ligne.idCryptoReseau, transaction);
          const { idCrypto } = await CryptoReseau.findByPk(ligne.idCryptoReseau, { transaction, rejectOnEmpty: true });
          fonds = { idCrypto };
        } else {
          if (!idTransaction) throw refuserChamp('idTransaction', 'Identifiant du paiement attendu');
          const idCompteMarchand = await this.trouverCompteMarchand(ligne, transaction);
          await exigerPaiementInedit(this.sequelize, 'paiementEffectue', idTransaction, idCompteMarchand, transaction);
          await ligne.update({ idCompteMarchand }, { transaction });
          fonds = { codeDevise: ligne.unite, idCompteMarchand };
        }
        const idTransactionExterne = txid ?? idTransaction;
        await ligne.update({ statut: 'execute', idTransactionExterne, dateExecution: maintenant }, { transaction });
        await this.registre.enregistrer(
          { libelle: `Remboursement ${reference}`, idRemboursement, lignes: mouvementRemboursement(montant, fonds) },
          transaction,
        );
        await dossier.update({ statut: 'rembourse', dateCloture: maintenant }, { transaction });
        await this.litiges.tracer(
          'remboursement.execute',
          dossier,
          auteur,
          { apres: { idTransactionExterne } },
          transaction,
        );
      },
    );
    const { idUtilisateur, decision } = litige;
    const { montant, unite } = remboursement;
    if (!idUtilisateur) return;
    this.notifications.annoncer('remboursementEffectue', idUtilisateur, {
      variables: ({ langue }) => ({
        litige: reference,
        montant: ecrireNombre(montant, unite, langue),
        unite,
        message: decision ?? '',
      }),
    });
  }

  /** Dernière proposition d'un litige verrouillé. Celui qui l'a faite ne la valide, ni ne la paie. */
  private async decider(
    reference: string,
    statut: Remboursement['statut'] | Remboursement['statut'][],
    auteur: Auteur,
    agir: (remboursement: Remboursement, litige: Litige, transaction: Transaction) => Promise<void>,
  ): Promise<{ litige: Litige; remboursement: Remboursement }> {
    const { litige, resultat } = await this.litiges.traiter(
      reference,
      ['remboursementPropose'],
      auteur,
      async (ligne, transaction) => {
        const remboursement = await Remboursement.findOne({
          where: { idLitige: ligne.idLitige, statut },
          order: [['idRemboursement', 'DESC']],
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!remboursement) throw etapeLitigeRefusee();
        if (remboursement.idMembreProposant === auteur.idMembre) {
          throw new ErreurMetier(409, 'SECONDE_PERSONNE_REQUISE', 'Cette décision revient à une autre personne.');
        }
        await agir(remboursement, ligne, transaction);
        return remboursement;
      },
    );
    return { litige, remboursement: resultat };
  }

  private async trouverDestination(
    idUtilisateur: string,
    { idCompteMobileMoney, crypto }: PropositionRemboursement,
    transaction: Transaction,
  ) {
    if (crypto) {
      const { symbole, reseau: code, adresse } = crypto;
      const reseau = await Reseau.findOne({ where: { code }, transaction });
      const monnaie = await Cryptomonnaie.findOne({ where: { symbole }, transaction });
      const liaison =
        reseau &&
        monnaie &&
        (await CryptoReseau.findOne({
          where: { idCrypto: monnaie.idCrypto, idReseau: reseau.idReseau },
          transaction,
        }));
      if (!liaison) throw refuserChamp('crypto', "Cette crypto n'existe pas sur ce réseau");
      const { idCryptoReseau } = liaison;
      return { unite: symbole, adresseCrypto: adresse, idCryptoReseau, decimales: monnaie.decimales };
    }
    const compte =
      idCompteMobileMoney !== undefined &&
      (await CompteMobileMoney.findOne({
        where: { idCompteMobileMoney, idUtilisateur, dateRetrait: null },
        transaction,
      }));
    if (!compte) throw refuserChamp('idCompteMobileMoney', "Ce compte n'est pas celui du client");
    const { idCompteMobileMoney: id } = compte;
    return { unite: DEVISE_ORDRES, idCompteMobileMoney: id, decimales: DECIMALES_DEVISE };
  }

  private async trouverCompteMarchand({ idCompteMobileMoney }: Remboursement, transaction: Transaction) {
    const compte = await CompteMobileMoney.findByPk(idCompteMobileMoney ?? '', { transaction, rejectOnEmpty: true });
    const marchand = await trouverCompteMarchand(compte.idOperateurPays, transaction);
    if (!marchand) {
      throw new ErreurMetier(
        409,
        'OPERATEUR_INDISPONIBLE',
        "Aucun compte marchand n'est en service chez cet opérateur.",
      );
    }
    return marchand.idCompteMarchand;
  }
}

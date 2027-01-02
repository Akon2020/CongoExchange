import { QueryTypes, type Sequelize, type Transaction } from 'sequelize';
import { CompteMarchand, CryptoReseau } from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';

/**
 * Une transaction ne compte que si l'opération est terminée ou le remboursement exécuté : un client ne peut pas
 * bloquer celle d'un autre.
 */
const USAGES = {
  paiementRecu: `SELECT o.reference FROM detailsAchats d JOIN operations o ON o.idOperation = d.idOperation
    WHERE d.idTransactionMobileMoney = :valeur AND d.idCompteMarchand = :portee AND o.statut = 'termine' LIMIT 1`,
  paiementEffectue: `SELECT o.reference FROM detailsVentes d JOIN operations o ON o.idOperation = d.idOperation
    WHERE d.idTransactionPaiement = :valeur AND d.idCompteMarchand = :portee AND o.statut = 'termine'
    UNION SELECT l.reference FROM remboursements r JOIN litiges l ON l.idLitige = r.idLitige
    WHERE r.idTransactionExterne = :valeur AND r.idCompteMarchand = :portee AND r.statut = 'execute' LIMIT 1`,
  txid: `SELECT o.reference FROM operations o JOIN (
      SELECT idOperation FROM detailsAchats WHERE txidEnvoi = :valeur
      UNION SELECT idOperation FROM detailsVentes WHERE txidReception = :valeur
      UNION SELECT idOperation FROM detailsRetraits WHERE txid = :valeur) d ON d.idOperation = o.idOperation
    WHERE o.idCryptoReseau = :portee AND o.statut = 'termine'
    UNION SELECT l.reference FROM remboursements r JOIN litiges l ON l.idLitige = r.idLitige
    WHERE r.idTransactionExterne = :valeur AND r.idCryptoReseau = :portee AND r.statut = 'execute' LIMIT 1`,
} as const;

async function exiger(
  sequelize: Sequelize,
  usage: keyof typeof USAGES,
  valeur: string,
  portee: string,
  transaction: Transaction,
): Promise<void> {
  const [trouvee] = await sequelize.query<{ reference: string }>(USAGES[usage], {
    type: QueryTypes.SELECT,
    replacements: { valeur, portee },
    transaction,
  });
  if (!trouvee) return;
  const { reference } = trouvee;
  throw new ErreurMetier(409, 'PAIEMENT_DEJA_UTILISE', `Cette transaction a déjà servi pour ${reference}.`, {
    details: { champ: usage === 'txid' ? 'txid' : 'idTransaction', reference },
  });
}

/** Le compte marchand est verrouillé : deux validations simultanées ne peuvent pas utiliser le même paiement. */
export async function exigerPaiementInedit(
  sequelize: Sequelize,
  usage: 'paiementRecu' | 'paiementEffectue',
  idTransaction: string,
  idCompteMarchand: string,
  transaction: Transaction,
): Promise<void> {
  await CompteMarchand.findByPk(idCompteMarchand, { transaction, lock: transaction.LOCK.UPDATE });
  await exiger(sequelize, usage, idTransaction, idCompteMarchand, transaction);
}

/** Même principe pour une transaction de la blockchain, sur son réseau. */
export async function exigerTxidInedit(
  sequelize: Sequelize,
  txid: string,
  idCryptoReseau: string,
  transaction: Transaction,
): Promise<void> {
  await CryptoReseau.findByPk(idCryptoReseau, { transaction, lock: transaction.LOCK.UPDATE });
  await exiger(sequelize, 'txid', txid, idCryptoReseau, transaction);
}

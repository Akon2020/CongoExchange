import type { Sequelize, Transaction } from 'sequelize';
import { ErreurMetier } from './erreurs';

/**
 * Exécute une transaction. Une ErreurMetier renvoyée (et non levée) est propagée après la validation :
 * les traces écrites, comme une tentative de connexion, sont conservées.
 */
export async function transactionTracee<T>(
  sequelize: Sequelize,
  traitement: (transaction: Transaction) => Promise<T | ErreurMetier>,
): Promise<T> {
  const resultat = await sequelize.transaction(traitement);
  if (resultat instanceof ErreurMetier) throw resultat;
  return resultat;
}

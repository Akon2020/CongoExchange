import { literal, Op, type Sequelize, type WhereOptions } from 'sequelize';
import { echapperJokers } from '../../lib/sql';

/** Dossiers (tickets, litiges) retrouvés par leur référence, leur client ou leur opération. */
export function chercherDossiers(sequelize: Sequelize, recherche: string): WhereOptions[] {
  const debut = sequelize.escape(`${echapperJokers(recherche)}%`);
  return [
    { reference: recherche.toUpperCase() },
    {
      idUtilisateur: {
        [Op.in]: literal(
          `(SELECT u.idUtilisateur FROM utilisateurs u
            WHERE u.prenom LIKE ${debut} OR u.nom LIKE ${debut} OR CONCAT(u.prenom, ' ', u.nom) LIKE ${debut})`,
        ),
      },
    },
    {
      idOperation: {
        [Op.in]: literal(`(SELECT o.idOperation FROM operations o WHERE o.reference LIKE ${debut})`),
      },
    },
  ];
}

import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class ExecutionTache extends Model<InferAttributes<ExecutionTache>, InferCreationAttributes<ExecutionTache>> {
  declare idExecutionTache: CreationOptional<string>;
  declare idTachePlanifiee: string;
  declare statut: 'enCours' | 'reussie' | 'echouee';
  declare dureeMs: CreationOptional<number | null>;
  declare erreur: CreationOptional<string | null>;
  declare dateDebut: Date;
  declare dateFin: CreationOptional<Date | null>;
}

export function initialiserExecutionTache(sequelize: Sequelize): void {
  ExecutionTache.init(
    {
      idExecutionTache: clePrimaire('idExecutionTache'),
      idTachePlanifiee: identifiant('idTachePlanifiee'),
      statut: { type: DataTypes.ENUM('enCours', 'reussie', 'echouee'), allowNull: false },
      dureeMs: DataTypes.INTEGER.UNSIGNED,
      erreur: DataTypes.STRING(500),
      dateDebut: { type: DataTypes.DATE(3), allowNull: false },
      dateFin: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'executionsTaches', timestamps: false },
  );
}

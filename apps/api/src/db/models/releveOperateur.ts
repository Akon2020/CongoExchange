import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const STATUTS_RELEVE = ['importe', 'enCours', 'cloture'] as const;

export class ReleveOperateur extends Model<InferAttributes<ReleveOperateur>, InferCreationAttributes<ReleveOperateur>> {
  declare idReleve: CreationOptional<string>;
  declare idCompteMarchand: string;
  declare dateJournee: string;
  declare dateDebut: Date;
  declare idFichier: string;
  declare totalReleve: string;
  declare nombreTransactions: number;
  declare soldeFinJournee: CreationOptional<string | null>;
  declare statut: CreationOptional<(typeof STATUTS_RELEVE)[number]>;
  declare idMembreImport: string;
  declare idMembreCloture: CreationOptional<string | null>;
  declare dateCloture: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserReleveOperateur(sequelize: Sequelize): void {
  ReleveOperateur.init(
    {
      idReleve: clePrimaire('idReleve'),
      idCompteMarchand: identifiant('idCompteMarchand'),
      dateJournee: { type: DataTypes.DATEONLY, allowNull: false },
      dateDebut: { type: DataTypes.DATE(3), allowNull: false },
      idFichier: identifiant('idFichier'),
      totalReleve: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
      nombreTransactions: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      soldeFinJournee: DataTypes.DECIMAL(18, 2),
      statut: { type: DataTypes.ENUM(...STATUTS_RELEVE), allowNull: false, defaultValue: 'importe' },
      idMembreImport: identifiant('idMembreImport'),
      idMembreCloture: identifiant('idMembreCloture'),
      dateCloture: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'relevesOperateurs' },
  );
}

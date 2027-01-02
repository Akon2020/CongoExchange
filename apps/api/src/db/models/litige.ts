import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const MOTIFS_LITIGE = [
  'paiementDouble',
  'montantDifferent',
  'mauvaisReseau',
  'paiementNonRattache',
  'venteNonPayee',
  'autre',
] as const;
export const STATUTS_LITIGE = [
  'aAnalyser',
  'enAttenteClient',
  'remboursementPropose',
  'rembourse',
  'refuse',
  'clos',
] as const;
export const ORIGINES_LITIGE = ['client', 'equipe', 'rapprochement'] as const;

export class Litige extends Model<InferAttributes<Litige>, InferCreationAttributes<Litige>> {
  declare idLitige: CreationOptional<string>;
  declare reference: string;
  declare idUtilisateur: CreationOptional<string | null>;
  declare idOperation: CreationOptional<string | null>;
  declare motif: (typeof MOTIFS_LITIGE)[number];
  declare description: string;
  declare montantEnJeu: CreationOptional<string | null>;
  declare uniteMontant: CreationOptional<string | null>;
  declare statut: CreationOptional<(typeof STATUTS_LITIGE)[number]>;
  declare origine: (typeof ORIGINES_LITIGE)[number];
  declare controles: CreationOptional<Record<string, boolean> | null>;
  declare idMembreAssigne: CreationOptional<string | null>;
  declare dateAssignation: CreationOptional<Date | null>;
  declare decision: CreationOptional<string | null>;
  declare dateCloture: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserLitige(sequelize: Sequelize): void {
  Litige.init(
    {
      idLitige: clePrimaire('idLitige'),
      reference: { type: DataTypes.STRING(20), allowNull: false },
      idUtilisateur: identifiant('idUtilisateur'),
      idOperation: identifiant('idOperation'),
      motif: { type: DataTypes.ENUM(...MOTIFS_LITIGE), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false },
      montantEnJeu: DataTypes.DECIMAL(36, 18),
      uniteMontant: DataTypes.STRING(10),
      statut: { type: DataTypes.ENUM(...STATUTS_LITIGE), allowNull: false, defaultValue: 'aAnalyser' },
      origine: { type: DataTypes.ENUM(...ORIGINES_LITIGE), allowNull: false },
      controles: DataTypes.JSON,
      idMembreAssigne: identifiant('idMembreAssigne'),
      dateAssignation: DataTypes.DATE(3),
      decision: DataTypes.TEXT,
      dateCloture: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'litiges' },
  );
}

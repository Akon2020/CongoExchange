import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const TYPES_COMPTE = [
  'clientDisponible',
  'clientBloque',
  'clientParrainage',
  'reserveCrypto',
  'reserveMobileMoney',
  'revenusFrais',
  'fraisReseau',
  'attente',
  'compensation',
] as const;

export class CompteRegistre extends Model<InferAttributes<CompteRegistre>, InferCreationAttributes<CompteRegistre>> {
  declare idCompteRegistre: CreationOptional<string>;
  declare type: (typeof TYPES_COMPTE)[number];
  declare idUtilisateur: CreationOptional<string | null>;
  declare idCrypto: CreationOptional<string | null>;
  declare codeDevise: CreationOptional<string | null>;
  declare idCompteMarchand: CreationOptional<string | null>;
  declare idAdresseReserve: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserCompteRegistre(sequelize: Sequelize): void {
  CompteRegistre.init(
    {
      idCompteRegistre: clePrimaire('idCompteRegistre'),
      type: { type: DataTypes.ENUM(...TYPES_COMPTE), allowNull: false },
      idUtilisateur: identifiant('idUtilisateur'),
      idCrypto: identifiant('idCrypto'),
      codeDevise: DataTypes.CHAR(3),
      idCompteMarchand: identifiant('idCompteMarchand'),
      idAdresseReserve: identifiant('idAdresseReserve'),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'comptesRegistre' },
  );
}

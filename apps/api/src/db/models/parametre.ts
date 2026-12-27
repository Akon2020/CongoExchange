import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class Parametre extends Model<InferAttributes<Parametre>, InferCreationAttributes<Parametre>> {
  declare idParametre: CreationOptional<string>;
  declare cle: string;
  declare portee: CreationOptional<string>;
  declare valeur: unknown;
  declare typeValeur: 'nombre' | 'texte' | 'booleen' | 'duree' | 'montant' | 'pourcentage' | 'json';
  declare unite: CreationOptional<string | null>;
  declare groupe: string;
  declare libelle: string;
  declare description: CreationOptional<string | null>;
  declare estSensible: CreationOptional<boolean>;
  declare estPublic: CreationOptional<boolean>;
  declare version: CreationOptional<number>;
  declare dateEffet: CreationOptional<Date>;
  declare idMembreModificateur: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserParametre(sequelize: Sequelize): void {
  Parametre.init(
    {
      idParametre: clePrimaire('idParametre'),
      cle: { type: DataTypes.STRING(80), allowNull: false },
      portee: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'global' },
      valeur: { type: DataTypes.JSON, allowNull: false },
      typeValeur: { type: DataTypes.ENUM('nombre', 'texte', 'booleen', 'duree', 'montant', 'pourcentage', 'json'), allowNull: false },
      unite: DataTypes.STRING(10),
      groupe: { type: DataTypes.STRING(40), allowNull: false },
      libelle: { type: DataTypes.STRING(160), allowNull: false },
      description: DataTypes.STRING(255),
      estSensible: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      estPublic: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
      dateEffet: { type: DataTypes.DATE(3), allowNull: false },
      idMembreModificateur: identifiant('idMembreModificateur'),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'parametres' },
  );
}

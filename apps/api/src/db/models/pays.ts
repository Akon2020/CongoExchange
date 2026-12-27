import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class Pays extends Model<InferAttributes<Pays>, InferCreationAttributes<Pays>> {
  declare idPays: CreationOptional<string>;
  declare codeIso2: string;
  declare nom: string;
  declare indicatifTelephonique: string;
  declare idDeviseLocale: string;
  declare region: 'afriqueCentrale' | 'afriqueOuest' | 'afriqueNord' | 'afriqueAustrale' | 'afriqueEst';
  declare estActif: CreationOptional<boolean>;
  declare inscriptionsOuvertes: CreationOptional<boolean>;
  declare ordreAffichage: CreationOptional<number>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserPays(sequelize: Sequelize): void {
  Pays.init(
    {
      idPays: clePrimaire('idPays'),
      codeIso2: { type: DataTypes.CHAR(2), allowNull: false },
      nom: { type: DataTypes.STRING(80), allowNull: false },
      indicatifTelephonique: { type: DataTypes.STRING(6), allowNull: false },
      idDeviseLocale: identifiant('idDeviseLocale'),
      region: { type: DataTypes.ENUM('afriqueCentrale', 'afriqueOuest', 'afriqueNord', 'afriqueAustrale', 'afriqueEst'), allowNull: false },
      estActif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      inscriptionsOuvertes: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      ordreAffichage: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'pays' },
  );
}

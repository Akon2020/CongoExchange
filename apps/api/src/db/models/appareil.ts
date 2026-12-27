import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class Appareil extends Model<InferAttributes<Appareil>, InferCreationAttributes<Appareil>> {
  declare idAppareil: CreationOptional<string>;
  declare idUtilisateur: string;
  declare empreinte: string;
  declare nom: string;
  declare plateforme: 'web' | 'android' | 'ios';
  declare jetonPush: CreationOptional<string | null>;
  declare dateDerniereVue: Date;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserAppareil(sequelize: Sequelize): void {
  Appareil.init(
    {
      idAppareil: clePrimaire('idAppareil'),
      idUtilisateur: identifiant('idUtilisateur'),
      empreinte: { type: DataTypes.CHAR(64), allowNull: false },
      nom: { type: DataTypes.STRING(120), allowNull: false },
      plateforme: { type: DataTypes.ENUM('web', 'android', 'ios'), allowNull: false },
      jetonPush: DataTypes.STRING(255),
      dateDerniereVue: { type: DataTypes.DATE(3), allowNull: false },
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'appareils', updatedAt: false },
  );
}

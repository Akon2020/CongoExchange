import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class VersionPage extends Model<InferAttributes<VersionPage>, InferCreationAttributes<VersionPage>> {
  declare idVersionPage: CreationOptional<string>;
  declare idPageContenu: string;
  declare langue: CreationOptional<string>;
  declare numeroVersion: string;
  declare titre: string;
  declare sousTitre: CreationOptional<string | null>;
  declare contenu: string;
  declare statut: CreationOptional<'brouillon' | 'publiee' | 'archivee'>;
  declare idMembreAuteur: string;
  declare datePublication: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserVersionPage(sequelize: Sequelize): void {
  VersionPage.init(
    {
      idVersionPage: clePrimaire('idVersionPage'),
      idPageContenu: identifiant('idPageContenu'),
      langue: { type: DataTypes.CHAR(2), allowNull: false, defaultValue: 'fr' },
      numeroVersion: { type: DataTypes.STRING(20), allowNull: false },
      titre: { type: DataTypes.STRING(160), allowNull: false },
      sousTitre: DataTypes.STRING(255),
      contenu: { type: DataTypes.TEXT('medium'), allowNull: false },
      statut: { type: DataTypes.ENUM('brouillon', 'publiee', 'archivee'), allowNull: false, defaultValue: 'brouillon' },
      idMembreAuteur: identifiant('idMembreAuteur'),
      datePublication: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'versionsPages' },
  );
}

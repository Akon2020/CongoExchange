import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class MembreEquipe extends Model<InferAttributes<MembreEquipe>, InferCreationAttributes<MembreEquipe>> {
  declare idMembre: CreationOptional<string>;
  declare nomComplet: string;
  declare email: string;
  declare telephone: CreationOptional<string | null>;
  declare idRole: string;
  declare motDePasseHash: CreationOptional<string | null>;
  declare dateModificationMotDePasse: CreationOptional<Date | null>;
  declare totpSecretChiffre: CreationOptional<Buffer | null>;
  declare dateActivationTotp: CreationOptional<Date | null>;
  declare dernierPasTotp: CreationOptional<string | null>;
  declare statut: CreationOptional<'invite' | 'actif' | 'suspendu' | 'desactive'>;
  declare langue: CreationOptional<string>;
  declare theme: CreationOptional<'systeme' | 'clair' | 'sombre'>;
  declare idMembreInvitant: CreationOptional<string | null>;
  declare dateDerniereConnexion: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserMembreEquipe(sequelize: Sequelize): void {
  MembreEquipe.init(
    {
      idMembre: clePrimaire('idMembre'),
      nomComplet: { type: DataTypes.STRING(160), allowNull: false },
      email: { type: DataTypes.STRING(190), allowNull: false },
      telephone: DataTypes.STRING(20),
      idRole: identifiant('idRole'),
      motDePasseHash: DataTypes.STRING(255),
      dateModificationMotDePasse: DataTypes.DATE(3),
      totpSecretChiffre: DataTypes.BLOB('tiny'),
      dateActivationTotp: DataTypes.DATE(3),
      dernierPasTotp: DataTypes.BIGINT.UNSIGNED,
      statut: { type: DataTypes.ENUM('invite', 'actif', 'suspendu', 'desactive'), allowNull: false, defaultValue: 'invite' },
      langue: { type: DataTypes.CHAR(2), allowNull: false, defaultValue: 'fr' },
      theme: { type: DataTypes.ENUM('systeme', 'clair', 'sombre'), allowNull: false, defaultValue: 'systeme' },
      idMembreInvitant: identifiant('idMembreInvitant'),
      dateDerniereConnexion: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'membresEquipe' },
  );
}

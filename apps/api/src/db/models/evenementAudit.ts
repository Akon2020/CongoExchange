import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class EvenementAudit extends Model<InferAttributes<EvenementAudit>, InferCreationAttributes<EvenementAudit>> {
  declare idEvenementAudit: CreationOptional<string>;
  declare acteur: 'membre' | 'client' | 'systeme';
  declare idMembre: CreationOptional<string | null>;
  declare idUtilisateur: CreationOptional<string | null>;
  declare action: string;
  declare entite: string;
  declare idEntite: CreationOptional<string | null>;
  declare valeurAvant: CreationOptional<Record<string, unknown> | null>;
  declare valeurApres: CreationOptional<Record<string, unknown> | null>;
  declare motif: CreationOptional<string | null>;
  declare idMembreApprobateur: CreationOptional<string | null>;
  declare adresseIp: CreationOptional<string | null>;
  declare appareil: CreationOptional<string | null>;
  declare idRequete: CreationOptional<string | null>;
  declare empreintePrecedente: CreationOptional<string | null>;
  declare empreinte: string;
  declare dateAction: CreationOptional<Date>;
}

export function initialiserEvenementAudit(sequelize: Sequelize): void {
  EvenementAudit.init(
    {
      idEvenementAudit: clePrimaire('idEvenementAudit'),
      acteur: { type: DataTypes.ENUM('membre', 'client', 'systeme'), allowNull: false },
      idMembre: identifiant('idMembre'),
      idUtilisateur: identifiant('idUtilisateur'),
      action: { type: DataTypes.STRING(80), allowNull: false },
      entite: { type: DataTypes.STRING(60), allowNull: false },
      idEntite: identifiant('idEntite'),
      valeurAvant: DataTypes.JSON,
      valeurApres: DataTypes.JSON,
      motif: DataTypes.STRING(255),
      idMembreApprobateur: identifiant('idMembreApprobateur'),
      adresseIp: DataTypes.STRING(45),
      appareil: DataTypes.STRING(160),
      idRequete: DataTypes.STRING(40),
      empreintePrecedente: DataTypes.CHAR(64),
      empreinte: { type: DataTypes.CHAR(64), allowNull: false },
      dateAction: { type: DataTypes.DATE(3), allowNull: false },
    },
    { sequelize, tableName: 'evenementsAudit', timestamps: false },
  );
}

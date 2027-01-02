import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class EnvoiMessage extends Model<InferAttributes<EnvoiMessage>, InferCreationAttributes<EnvoiMessage>> {
  declare idEnvoiMessage: CreationOptional<string>;
  declare idModeleMessage: CreationOptional<string | null>;
  declare idUtilisateur: CreationOptional<string | null>;
  declare idMembre: CreationOptional<string | null>;
  declare canal: 'email' | 'sms' | 'push';
  declare destinationMasquee: string;
  /** Vidé dès que le message est parti. */
  declare contenuChiffre: CreationOptional<Buffer | null>;
  declare statut: CreationOptional<'enFile' | 'envoye' | 'delivre' | 'echoue' | 'abandonne'>;
  declare fournisseur: CreationOptional<string | null>;
  declare idExterne: CreationOptional<string | null>;
  declare nombreTentatives: CreationOptional<number>;
  declare derniereErreur: CreationOptional<string | null>;
  declare dateProchainEssai: CreationOptional<Date | null>;
  declare dateLimite: CreationOptional<Date | null>;
  declare dateEnvoi: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserEnvoiMessage(sequelize: Sequelize): void {
  EnvoiMessage.init(
    {
      idEnvoiMessage: clePrimaire('idEnvoiMessage'),
      idModeleMessage: identifiant('idModeleMessage'),
      idUtilisateur: identifiant('idUtilisateur'),
      idMembre: identifiant('idMembre'),
      canal: { type: DataTypes.ENUM('email', 'sms', 'push'), allowNull: false },
      destinationMasquee: { type: DataTypes.STRING(190), allowNull: false },
      contenuChiffre: DataTypes.BLOB,
      statut: {
        type: DataTypes.ENUM('enFile', 'envoye', 'delivre', 'echoue', 'abandonne'),
        allowNull: false,
        defaultValue: 'enFile',
      },
      fournisseur: DataTypes.STRING(40),
      idExterne: DataTypes.STRING(120),
      nombreTentatives: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      derniereErreur: DataTypes.STRING(255),
      dateProchainEssai: DataTypes.DATE(3),
      dateLimite: DataTypes.DATE(3),
      dateEnvoi: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'envoisMessages' },
  );
}

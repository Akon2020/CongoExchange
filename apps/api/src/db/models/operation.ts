import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const TYPES_OPERATION = [
  'achat',
  'vente',
  'conversion',
  'envoi',
  'depot',
  'retrait',
  'retraitParrainage',
] as const;
export type TypeOperation = (typeof TYPES_OPERATION)[number];

export const STATUTS_OPERATION = [
  'initie',
  'enAttentePaiement',
  'paiementDeclare',
  'enVerification',
  'enTraitement',
  'termine',
  'confirme',
  'echoue',
  'annule',
] as const;
export type StatutOperation = (typeof STATUTS_OPERATION)[number];

export class Operation extends Model<InferAttributes<Operation>, InferCreationAttributes<Operation>> {
  declare idOperation: CreationOptional<string>;
  declare reference: string;
  declare idUtilisateur: string;
  declare type: TypeOperation;
  declare statut: CreationOptional<StatutOperation>;
  declare idCrypto: string;
  declare idCryptoReseau: CreationOptional<string | null>;
  declare montantCrypto: string;
  declare montantFiat: CreationOptional<string | null>;
  declare codeDevise: CreationOptional<string | null>;
  declare coursApplique: CreationOptional<string | null>;
  declare pourcentageFrais: string;
  declare montantFrais: string;
  declare uniteFrais: string;
  declare montantTotal: string;
  declare cleIdempotence: string;
  declare plateforme: 'web' | 'android' | 'ios' | 'backoffice';
  declare adresseIp: CreationOptional<string | null>;
  declare idMembreAssigne: CreationOptional<string | null>;
  declare dateAssignation: CreationOptional<Date | null>;
  declare dateExpiration: CreationOptional<Date | null>;
  declare dateFin: CreationOptional<Date | null>;
  declare motifEchec: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserOperation(sequelize: Sequelize): void {
  Operation.init(
    {
      idOperation: clePrimaire('idOperation'),
      reference: { type: DataTypes.STRING(20), allowNull: false },
      idUtilisateur: identifiant('idUtilisateur'),
      type: { type: DataTypes.ENUM(...TYPES_OPERATION), allowNull: false },
      statut: { type: DataTypes.ENUM(...STATUTS_OPERATION), allowNull: false, defaultValue: 'initie' },
      idCrypto: identifiant('idCrypto'),
      idCryptoReseau: identifiant('idCryptoReseau'),
      montantCrypto: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      montantFiat: DataTypes.DECIMAL(18, 2),
      codeDevise: DataTypes.CHAR(3),
      coursApplique: DataTypes.DECIMAL(36, 18),
      pourcentageFrais: { type: DataTypes.DECIMAL(6, 3), allowNull: false },
      montantFrais: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      uniteFrais: { type: DataTypes.STRING(10), allowNull: false },
      montantTotal: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      cleIdempotence: { type: DataTypes.STRING(64), allowNull: false },
      plateforme: { type: DataTypes.ENUM('web', 'android', 'ios', 'backoffice'), allowNull: false },
      adresseIp: DataTypes.STRING(45),
      idMembreAssigne: identifiant('idMembreAssigne'),
      dateAssignation: DataTypes.DATE(3),
      dateExpiration: DataTypes.DATE(3),
      dateFin: DataTypes.DATE(3),
      motifEchec: DataTypes.STRING(255),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'operations' },
  );
}

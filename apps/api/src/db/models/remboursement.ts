import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const STATUTS_REMBOURSEMENT = ['propose', 'valide', 'execute', 'refuse'] as const;
export const PAYEURS_FRAIS = ['congoExchange', 'client'] as const;

export class Remboursement extends Model<InferAttributes<Remboursement>, InferCreationAttributes<Remboursement>> {
  declare idRemboursement: CreationOptional<string>;
  declare idLitige: string;
  declare montant: string;
  declare unite: string;
  declare idCompteMobileMoney: CreationOptional<string | null>;
  declare idCompteMarchand: CreationOptional<string | null>;
  declare adresseCrypto: CreationOptional<string | null>;
  declare idCryptoReseau: CreationOptional<string | null>;
  declare fraisOperateurACharge: CreationOptional<(typeof PAYEURS_FRAIS)[number]>;
  declare statut: CreationOptional<(typeof STATUTS_REMBOURSEMENT)[number]>;
  declare idMembreProposant: string;
  declare idMembreValidateur: CreationOptional<string | null>;
  declare idTransactionExterne: CreationOptional<string | null>;
  declare motifRefus: CreationOptional<string | null>;
  declare dateValidation: CreationOptional<Date | null>;
  declare dateExecution: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserRemboursement(sequelize: Sequelize): void {
  Remboursement.init(
    {
      idRemboursement: clePrimaire('idRemboursement'),
      idLitige: identifiant('idLitige'),
      montant: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      unite: { type: DataTypes.STRING(10), allowNull: false },
      idCompteMobileMoney: identifiant('idCompteMobileMoney'),
      idCompteMarchand: identifiant('idCompteMarchand'),
      adresseCrypto: DataTypes.STRING(128),
      idCryptoReseau: identifiant('idCryptoReseau'),
      fraisOperateurACharge: {
        type: DataTypes.ENUM(...PAYEURS_FRAIS),
        allowNull: false,
        defaultValue: 'congoExchange',
      },
      statut: { type: DataTypes.ENUM(...STATUTS_REMBOURSEMENT), allowNull: false, defaultValue: 'propose' },
      idMembreProposant: identifiant('idMembreProposant'),
      idMembreValidateur: identifiant('idMembreValidateur'),
      idTransactionExterne: DataTypes.STRING(128),
      motifRefus: DataTypes.STRING(255),
      dateValidation: DataTypes.DATE(3),
      dateExecution: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'remboursements' },
  );
}

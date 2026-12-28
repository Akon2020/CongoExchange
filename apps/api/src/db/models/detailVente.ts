import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { identifiant } from './colonnes';

export class DetailVente extends Model<InferAttributes<DetailVente>, InferCreationAttributes<DetailVente>> {
  declare idOperation: string;
  declare idCompteMobileMoney: string;
  declare depuisPortefeuilleInterne: CreationOptional<boolean>;
  declare adresseEnvoi: CreationOptional<string | null>;
  declare dateExpirationAdresse: CreationOptional<Date | null>;
  declare txidReception: CreationOptional<string | null>;
  declare confirmations: CreationOptional<number>;
  declare idCompteMarchand: CreationOptional<string | null>;
  declare idTransactionPaiement: CreationOptional<string | null>;
  declare idFichierPreuve: CreationOptional<string | null>;
  declare datePaiement: CreationOptional<Date | null>;
}

export function initialiserDetailVente(sequelize: Sequelize): void {
  DetailVente.init(
    {
      idOperation: { ...identifiant('idOperation'), primaryKey: true },
      idCompteMobileMoney: identifiant('idCompteMobileMoney'),
      depuisPortefeuilleInterne: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      adresseEnvoi: DataTypes.STRING(128),
      dateExpirationAdresse: DataTypes.DATE(3),
      txidReception: DataTypes.STRING(128),
      confirmations: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      idCompteMarchand: identifiant('idCompteMarchand'),
      idTransactionPaiement: DataTypes.STRING(60),
      idFichierPreuve: identifiant('idFichierPreuve'),
      datePaiement: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'detailsVentes', timestamps: false },
  );
}

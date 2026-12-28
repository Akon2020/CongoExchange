import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { identifiant } from './colonnes';

export class DetailAchat extends Model<InferAttributes<DetailAchat>, InferCreationAttributes<DetailAchat>> {
  declare idOperation: string;
  declare idCompteMobileMoney: string;
  declare idCompteMarchand: string;
  declare versPortefeuilleInterne: CreationOptional<boolean>;
  declare adresseReception: CreationOptional<string | null>;
  declare idTransactionMobileMoney: CreationOptional<string | null>;
  declare idFichierPreuve: CreationOptional<string | null>;
  declare dateDeclarationPaiement: CreationOptional<Date | null>;
  declare txidEnvoi: CreationOptional<string | null>;
}

export function initialiserDetailAchat(sequelize: Sequelize): void {
  DetailAchat.init(
    {
      idOperation: { ...identifiant('idOperation'), primaryKey: true },
      idCompteMobileMoney: identifiant('idCompteMobileMoney'),
      idCompteMarchand: identifiant('idCompteMarchand'),
      versPortefeuilleInterne: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      adresseReception: DataTypes.STRING(128),
      idTransactionMobileMoney: DataTypes.STRING(60),
      idFichierPreuve: identifiant('idFichierPreuve'),
      dateDeclarationPaiement: DataTypes.DATE(3),
      txidEnvoi: DataTypes.STRING(128),
    },
    { sequelize, tableName: 'detailsAchats', timestamps: false },
  );
}

import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class CoursCrypto extends Model<InferAttributes<CoursCrypto>, InferCreationAttributes<CoursCrypto>> {
  declare idCours: CreationOptional<string>;
  declare idCrypto: string;
  declare prixUsd: string;
  declare variation24h: CreationOptional<string | null>;
  declare volume24hUsd: CreationOptional<string | null>;
  declare capitalisationUsd: CreationOptional<string | null>;
  declare plusHaut24hUsd: CreationOptional<string | null>;
  declare plusBas24hUsd: CreationOptional<string | null>;
  declare rangCapitalisation: CreationOptional<number | null>;
  declare dateCours: Date;
}

export function initialiserCoursCrypto(sequelize: Sequelize): void {
  CoursCrypto.init(
    {
      idCours: clePrimaire('idCours'),
      idCrypto: identifiant('idCrypto'),
      prixUsd: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      variation24h: DataTypes.DECIMAL(6, 3),
      volume24hUsd: DataTypes.DECIMAL(24, 2),
      capitalisationUsd: DataTypes.DECIMAL(24, 2),
      plusHaut24hUsd: DataTypes.DECIMAL(36, 18),
      plusBas24hUsd: DataTypes.DECIMAL(36, 18),
      rangCapitalisation: DataTypes.INTEGER.UNSIGNED,
      dateCours: { type: DataTypes.DATE(3), allowNull: false },
    },
    { sequelize, tableName: 'coursCrypto', timestamps: false },
  );
}

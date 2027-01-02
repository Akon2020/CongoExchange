import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class PieceLitige extends Model<InferAttributes<PieceLitige>, InferCreationAttributes<PieceLitige>> {
  declare idPieceLitige: CreationOptional<string>;
  declare idLitige: string;
  declare idFichier: string;
  declare description: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserPieceLitige(sequelize: Sequelize): void {
  PieceLitige.init(
    {
      idPieceLitige: clePrimaire('idPieceLitige'),
      idLitige: identifiant('idLitige'),
      idFichier: identifiant('idFichier'),
      description: DataTypes.STRING(160),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'piecesLitiges', updatedAt: false },
  );
}

import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class PieceJointeTicket extends Model<
  InferAttributes<PieceJointeTicket>,
  InferCreationAttributes<PieceJointeTicket>
> {
  declare idPieceJointe: CreationOptional<string>;
  declare idMessageTicket: string;
  declare idFichier: string;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserPieceJointeTicket(sequelize: Sequelize): void {
  PieceJointeTicket.init(
    {
      idPieceJointe: clePrimaire('idPieceJointe'),
      idMessageTicket: identifiant('idMessageTicket'),
      idFichier: identifiant('idFichier'),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'piecesJointesTickets', updatedAt: false },
  );
}

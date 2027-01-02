import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class MessageTicket extends Model<InferAttributes<MessageTicket>, InferCreationAttributes<MessageTicket>> {
  declare idMessageTicket: CreationOptional<string>;
  declare idTicket: string;
  declare auteur: 'client' | 'membre' | 'systeme';
  declare idMembre: CreationOptional<string | null>;
  declare contenu: string;
  declare estNoteInterne: CreationOptional<boolean>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserMessageTicket(sequelize: Sequelize): void {
  MessageTicket.init(
    {
      idMessageTicket: clePrimaire('idMessageTicket'),
      idTicket: identifiant('idTicket'),
      auteur: { type: DataTypes.ENUM('client', 'membre', 'systeme'), allowNull: false },
      idMembre: identifiant('idMembre'),
      contenu: { type: DataTypes.TEXT, allowNull: false },
      estNoteInterne: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'messagesTickets', updatedAt: false },
  );
}

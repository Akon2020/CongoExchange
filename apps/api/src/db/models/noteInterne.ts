import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class NoteInterne extends Model<InferAttributes<NoteInterne>, InferCreationAttributes<NoteInterne>> {
  declare idNoteInterne: CreationOptional<string>;
  declare idUtilisateur: string;
  declare idMembre: string;
  declare contenu: string;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserNoteInterne(sequelize: Sequelize): void {
  NoteInterne.init(
    {
      idNoteInterne: clePrimaire('idNoteInterne'),
      idUtilisateur: identifiant('idUtilisateur'),
      idMembre: identifiant('idMembre'),
      contenu: { type: DataTypes.TEXT, allowNull: false },
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'notesInternes', updatedAt: false },
  );
}

import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class InvitationEquipe extends Model<InferAttributes<InvitationEquipe>, InferCreationAttributes<InvitationEquipe>> {
  declare idInvitation: CreationOptional<string>;
  declare email: string;
  declare nomComplet: string;
  declare idRole: string;
  declare jetonHash: string;
  declare idMembreInvitant: string;
  declare idMembreCree: CreationOptional<string | null>;
  declare statut: CreationOptional<'envoyee' | 'acceptee' | 'expiree' | 'revoquee'>;
  declare dateExpiration: Date;
  declare dateAcceptation: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserInvitationEquipe(sequelize: Sequelize): void {
  InvitationEquipe.init(
    {
      idInvitation: clePrimaire('idInvitation'),
      email: { type: DataTypes.STRING(190), allowNull: false },
      nomComplet: { type: DataTypes.STRING(160), allowNull: false },
      idRole: identifiant('idRole'),
      jetonHash: { type: DataTypes.CHAR(64), allowNull: false },
      idMembreInvitant: identifiant('idMembreInvitant'),
      idMembreCree: identifiant('idMembreCree'),
      statut: { type: DataTypes.ENUM('envoyee', 'acceptee', 'expiree', 'revoquee'), allowNull: false, defaultValue: 'envoyee' },
      dateExpiration: { type: DataTypes.DATE(3), allowNull: false },
      dateAcceptation: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'invitationsEquipe', updatedAt: false },
  );
}

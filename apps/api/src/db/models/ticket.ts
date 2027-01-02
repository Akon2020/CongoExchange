import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const CATEGORIES_TICKET = [
  'achat',
  'vente',
  'depot',
  'retrait',
  'identite',
  'compte',
  'parrainage',
  'autre',
] as const;
export const STATUTS_TICKET = ['ouvert', 'enAttenteClient', 'resolu', 'ferme'] as const;
export const PRIORITES_TICKET = ['basse', 'normale', 'haute'] as const;
export const CANAUX_TICKET = ['application', 'web', 'whatsapp', 'email'] as const;

export class Ticket extends Model<InferAttributes<Ticket>, InferCreationAttributes<Ticket>> {
  declare idTicket: CreationOptional<string>;
  declare reference: string;
  declare idUtilisateur: string;
  declare idOperation: CreationOptional<string | null>;
  declare sujet: string;
  declare categorie: (typeof CATEGORIES_TICKET)[number];
  declare statut: CreationOptional<(typeof STATUTS_TICKET)[number]>;
  declare priorite: CreationOptional<(typeof PRIORITES_TICKET)[number]>;
  declare canal: (typeof CANAUX_TICKET)[number];
  declare idMembreAssigne: CreationOptional<string | null>;
  declare dateResolution: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserTicket(sequelize: Sequelize): void {
  Ticket.init(
    {
      idTicket: clePrimaire('idTicket'),
      reference: { type: DataTypes.STRING(20), allowNull: false },
      idUtilisateur: identifiant('idUtilisateur'),
      idOperation: identifiant('idOperation'),
      sujet: { type: DataTypes.STRING(160), allowNull: false },
      categorie: { type: DataTypes.ENUM(...CATEGORIES_TICKET), allowNull: false },
      statut: { type: DataTypes.ENUM(...STATUTS_TICKET), allowNull: false, defaultValue: 'ouvert' },
      priorite: { type: DataTypes.ENUM(...PRIORITES_TICKET), allowNull: false, defaultValue: 'normale' },
      canal: { type: DataTypes.ENUM(...CANAUX_TICKET), allowNull: false },
      idMembreAssigne: identifiant('idMembreAssigne'),
      dateResolution: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'tickets' },
  );
}

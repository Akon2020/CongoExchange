import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

const CATEGORIES = [
  'pieceIdentite',
  'selfie',
  'justificatifDomicile',
  'preuvePaiement',
  'pieceLitige',
  'pieceJointeTicket',
  'releveOperateur',
  'exportDonnees',
  'exportRapport',
  'justificatifAjustement',
] as const;
export type CategorieFichier = (typeof CATEGORIES)[number];

export class Fichier extends Model<InferAttributes<Fichier>, InferCreationAttributes<Fichier>> {
  declare idFichier: CreationOptional<string>;
  declare categorie: CategorieFichier;
  declare cheminStockage: string;
  declare nomOriginal: CreationOptional<string | null>;
  declare typeMime: string;
  declare tailleOctets: number;
  declare empreinteSha256: string;
  declare estChiffre: CreationOptional<boolean>;
  declare idUtilisateur: CreationOptional<string | null>;
  declare idMembre: CreationOptional<string | null>;
  declare dateSuppressionPrevue: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserFichier(sequelize: Sequelize): void {
  Fichier.init(
    {
      idFichier: clePrimaire('idFichier'),
      categorie: { type: DataTypes.ENUM(...CATEGORIES), allowNull: false },
      cheminStockage: { type: DataTypes.STRING(255), allowNull: false },
      nomOriginal: DataTypes.STRING(180),
      typeMime: { type: DataTypes.STRING(80), allowNull: false },
      tailleOctets: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      empreinteSha256: { type: DataTypes.CHAR(64), allowNull: false },
      estChiffre: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      idUtilisateur: identifiant('idUtilisateur'),
      idMembre: identifiant('idMembre'),
      dateSuppressionPrevue: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'fichiers', updatedAt: false },
  );
}

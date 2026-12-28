import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const TYPES_DOCUMENT = ['carteElecteur', 'passeport', 'permisConduire', 'justificatifDomicile'] as const;
export type TypeDocument = (typeof TYPES_DOCUMENT)[number];
export const STATUTS_VERIFICATION = [
  'enAttente',
  'enCours',
  'validee',
  'refusee',
  'nouveauDocumentDemande',
] as const;
export type StatutVerification = (typeof STATUTS_VERIFICATION)[number];

export class VerificationIdentite extends Model<
  InferAttributes<VerificationIdentite>,
  InferCreationAttributes<VerificationIdentite>
> {
  declare idVerificationIdentite: CreationOptional<string>;
  declare idUtilisateur: string;
  declare niveauDemande: number;
  declare typeDocument: TypeDocument;
  declare idPaysDocument: CreationOptional<string | null>;
  declare numeroDocumentChiffre: CreationOptional<Buffer | null>;
  declare nomDeclare: string;
  declare dateNaissance: CreationOptional<string | null>;
  declare statut: CreationOptional<StatutVerification>;
  declare motifRefus: CreationOptional<string | null>;
  declare controles: CreationOptional<Record<string, boolean> | null>;
  declare idMembreExaminateur: CreationOptional<string | null>;
  declare dateSoumission: Date;
  declare dateDecision: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserVerificationIdentite(sequelize: Sequelize): void {
  VerificationIdentite.init(
    {
      idVerificationIdentite: clePrimaire('idVerificationIdentite'),
      idUtilisateur: identifiant('idUtilisateur'),
      niveauDemande: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
      typeDocument: { type: DataTypes.ENUM(...TYPES_DOCUMENT), allowNull: false },
      idPaysDocument: identifiant('idPaysDocument'),
      numeroDocumentChiffre: DataTypes.BLOB('tiny'),
      nomDeclare: { type: DataTypes.STRING(160), allowNull: false },
      dateNaissance: DataTypes.DATEONLY,
      statut: { type: DataTypes.ENUM(...STATUTS_VERIFICATION), allowNull: false, defaultValue: 'enAttente' },
      motifRefus: DataTypes.STRING(255),
      controles: DataTypes.JSON,
      idMembreExaminateur: identifiant('idMembreExaminateur'),
      dateSoumission: { type: DataTypes.DATE(3), allowNull: false },
      dateDecision: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'verificationsIdentite' },
  );
}

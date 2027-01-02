import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const MOTIFS_AJUSTEMENT = [
  'gesteCommercial',
  'correctionErreur',
  'incidentTechnique',
  'decisionLitige',
  'autre',
] as const;
export const STATUTS_AJUSTEMENT = ['enAttente', 'approuve', 'refuse'] as const;

export class AjustementSolde extends Model<InferAttributes<AjustementSolde>, InferCreationAttributes<AjustementSolde>> {
  declare idAjustementSolde: CreationOptional<string>;
  declare idUtilisateur: string;
  declare idCrypto: string;
  declare sens: 'credit' | 'debit';
  declare montant: string;
  declare motif: (typeof MOTIFS_AJUSTEMENT)[number];
  declare commentaire: CreationOptional<string | null>;
  declare referenceLiee: CreationOptional<string | null>;
  declare idFichierJustificatif: CreationOptional<string | null>;
  declare statut: CreationOptional<(typeof STATUTS_AJUSTEMENT)[number]>;
  declare idMembreDemandeur: string;
  declare idMembreApprobateur: CreationOptional<string | null>;
  declare dateDecision: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserAjustementSolde(sequelize: Sequelize): void {
  AjustementSolde.init(
    {
      idAjustementSolde: clePrimaire('idAjustementSolde'),
      idUtilisateur: identifiant('idUtilisateur'),
      idCrypto: identifiant('idCrypto'),
      sens: { type: DataTypes.ENUM('credit', 'debit'), allowNull: false },
      montant: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      motif: { type: DataTypes.ENUM(...MOTIFS_AJUSTEMENT), allowNull: false },
      commentaire: DataTypes.STRING(255),
      referenceLiee: DataTypes.STRING(20),
      idFichierJustificatif: identifiant('idFichierJustificatif'),
      statut: { type: DataTypes.ENUM(...STATUTS_AJUSTEMENT), allowNull: false, defaultValue: 'enAttente' },
      idMembreDemandeur: identifiant('idMembreDemandeur'),
      idMembreApprobateur: identifiant('idMembreApprobateur'),
      dateDecision: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'ajustementsSolde' },
  );
}

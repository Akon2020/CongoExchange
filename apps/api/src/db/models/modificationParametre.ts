import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class ModificationParametre extends Model<InferAttributes<ModificationParametre>, InferCreationAttributes<ModificationParametre>> {
  declare idModificationParametre: CreationOptional<string>;
  declare idParametre: CreationOptional<string | null>;
  declare entite: CreationOptional<string>;
  declare idEntite: CreationOptional<string | null>;
  declare nature: CreationOptional<'modification' | 'creation'>;
  declare section: string;
  declare libelle: string;
  declare ancienneValeur: Record<string, unknown>;
  declare nouvelleValeur: Record<string, unknown>;
  declare motif: string;
  declare statut: CreationOptional<'enAttente' | 'approuvee' | 'refusee' | 'appliquee' | 'annulee'>;
  declare dateEffet: CreationOptional<Date | null>;
  declare idMembreDemandeur: string;
  declare idMembreApprobateur: CreationOptional<string | null>;
  declare motifRefus: CreationOptional<string | null>;
  declare idModificationRestauree: CreationOptional<string | null>;
  declare dateDecision: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserModificationParametre(sequelize: Sequelize): void {
  ModificationParametre.init(
    {
      idModificationParametre: clePrimaire('idModificationParametre'),
      idParametre: identifiant('idParametre'),
      entite: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'parametres' },
      idEntite: identifiant('idEntite'),
      nature: { type: DataTypes.ENUM('modification', 'creation'), allowNull: false, defaultValue: 'modification' },
      section: { type: DataTypes.STRING(40), allowNull: false },
      libelle: { type: DataTypes.STRING(160), allowNull: false },
      ancienneValeur: { type: DataTypes.JSON, allowNull: false },
      nouvelleValeur: { type: DataTypes.JSON, allowNull: false },
      motif: { type: DataTypes.STRING(255), allowNull: false },
      statut: { type: DataTypes.ENUM('enAttente', 'approuvee', 'refusee', 'appliquee', 'annulee'), allowNull: false, defaultValue: 'enAttente' },
      dateEffet: DataTypes.DATE(3),
      idMembreDemandeur: identifiant('idMembreDemandeur'),
      idMembreApprobateur: identifiant('idMembreApprobateur'),
      motifRefus: DataTypes.STRING(255),
      idModificationRestauree: identifiant('idModificationRestauree'),
      dateDecision: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'modificationsParametres' },
  );
}

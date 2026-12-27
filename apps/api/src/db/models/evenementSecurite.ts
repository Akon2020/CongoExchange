import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class EvenementSecurite extends Model<InferAttributes<EvenementSecurite>, InferCreationAttributes<EvenementSecurite>> {
  declare idEvenementSecurite: CreationOptional<string>;
  declare type: 'rafaleEchecs' | 'nouvelAppareil' | 'inscriptionsSerie' | 'connexionHorsHoraires' | 'limiteDepassee' | 'autre';
  declare gravite: 'basse' | 'moyenne' | 'haute';
  declare idUtilisateur: CreationOptional<string | null>;
  declare idMembre: CreationOptional<string | null>;
  declare adresseIp: CreationOptional<string | null>;
  declare details: CreationOptional<Record<string, unknown> | null>;
  declare statut: CreationOptional<'aExaminer' | 'examine' | 'ignore'>;
  declare idMembreExaminateur: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserEvenementSecurite(sequelize: Sequelize): void {
  EvenementSecurite.init(
    {
      idEvenementSecurite: clePrimaire('idEvenementSecurite'),
      type: { type: DataTypes.ENUM('rafaleEchecs', 'nouvelAppareil', 'inscriptionsSerie', 'connexionHorsHoraires', 'limiteDepassee', 'autre'), allowNull: false },
      gravite: { type: DataTypes.ENUM('basse', 'moyenne', 'haute'), allowNull: false },
      idUtilisateur: identifiant('idUtilisateur'),
      idMembre: identifiant('idMembre'),
      adresseIp: DataTypes.STRING(45),
      details: DataTypes.JSON,
      statut: { type: DataTypes.ENUM('aExaminer', 'examine', 'ignore'), allowNull: false, defaultValue: 'aExaminer' },
      idMembreExaminateur: identifiant('idMembreExaminateur'),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'evenementsSecurite' },
  );
}

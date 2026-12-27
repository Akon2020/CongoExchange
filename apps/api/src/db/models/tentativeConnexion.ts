import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class TentativeConnexion extends Model<InferAttributes<TentativeConnexion>, InferCreationAttributes<TentativeConnexion>> {
  declare idTentative: CreationOptional<string>;
  declare idUtilisateur: CreationOptional<string | null>;
  declare idMembre: CreationOptional<string | null>;
  declare identifiantSaisi: string;
  declare estReussie: boolean;
  declare motifEchec: CreationOptional<'motDePasse' | 'codeInvalide' | 'compteBloque' | 'compteSuspendu' | 'ipBloquee' | null>;
  declare adresseIp: string;
  declare nomAppareil: CreationOptional<string | null>;
  declare ville: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserTentativeConnexion(sequelize: Sequelize): void {
  TentativeConnexion.init(
    {
      idTentative: clePrimaire('idTentative'),
      idUtilisateur: identifiant('idUtilisateur'),
      idMembre: identifiant('idMembre'),
      identifiantSaisi: { type: DataTypes.STRING(190), allowNull: false },
      estReussie: { type: DataTypes.BOOLEAN, allowNull: false },
      motifEchec: DataTypes.ENUM('motDePasse', 'codeInvalide', 'compteBloque', 'compteSuspendu', 'ipBloquee'),
      adresseIp: { type: DataTypes.STRING(45), allowNull: false },
      nomAppareil: DataTypes.STRING(120),
      ville: DataTypes.STRING(80),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'tentativesConnexion', updatedAt: false },
  );
}

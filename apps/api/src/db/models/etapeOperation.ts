import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';
import { STATUTS_OPERATION, type StatutOperation } from './operation';

export class EtapeOperation extends Model<
  InferAttributes<EtapeOperation>,
  InferCreationAttributes<EtapeOperation>
> {
  declare idEtapeOperation: CreationOptional<string>;
  declare idOperation: string;
  declare statutPrecedent: CreationOptional<StatutOperation | null>;
  declare statutNouveau: StatutOperation;
  declare auteur: 'client' | 'membre' | 'systeme';
  declare idMembre: CreationOptional<string | null>;
  declare commentaire: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserEtapeOperation(sequelize: Sequelize): void {
  EtapeOperation.init(
    {
      idEtapeOperation: clePrimaire('idEtapeOperation'),
      idOperation: identifiant('idOperation'),
      statutPrecedent: DataTypes.ENUM(...STATUTS_OPERATION),
      statutNouveau: { type: DataTypes.ENUM(...STATUTS_OPERATION), allowNull: false },
      auteur: { type: DataTypes.ENUM('client', 'membre', 'systeme'), allowNull: false },
      idMembre: identifiant('idMembre'),
      commentaire: DataTypes.STRING(255),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'etapesOperations', updatedAt: false },
  );
}

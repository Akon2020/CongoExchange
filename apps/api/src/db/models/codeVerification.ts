import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class CodeVerification extends Model<InferAttributes<CodeVerification>, InferCreationAttributes<CodeVerification>> {
  declare idCodeVerification: CreationOptional<string>;
  declare idUtilisateur: CreationOptional<string | null>;
  declare idMembre: CreationOptional<string | null>;
  declare objet: 'verificationEmail' | 'connexion' | 'reinitialisationMotDePasse' | 'retrait' | 'suppressionCompte' | 'changementNumero';
  declare canal: 'email' | 'sms';
  declare destination: string;
  declare codeHash: string;
  declare referenceCible: CreationOptional<string | null>;
  declare nombreEssais: CreationOptional<number>;
  declare dateExpiration: Date;
  declare dateUtilisation: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserCodeVerification(sequelize: Sequelize): void {
  CodeVerification.init(
    {
      idCodeVerification: clePrimaire('idCodeVerification'),
      idUtilisateur: identifiant('idUtilisateur'),
      idMembre: identifiant('idMembre'),
      objet: { type: DataTypes.ENUM('verificationEmail', 'connexion', 'reinitialisationMotDePasse', 'retrait', 'suppressionCompte', 'changementNumero'), allowNull: false },
      canal: { type: DataTypes.ENUM('email', 'sms'), allowNull: false },
      destination: { type: DataTypes.STRING(190), allowNull: false },
      codeHash: { type: DataTypes.CHAR(64), allowNull: false },
      referenceCible: DataTypes.STRING(30),
      nombreEssais: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      dateExpiration: { type: DataTypes.DATE(3), allowNull: false },
      dateUtilisation: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'codesVerification', updatedAt: false },
  );
}

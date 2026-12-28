import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const FACES = ['recto', 'verso', 'selfie', 'justificatif'] as const;
export type Face = (typeof FACES)[number];

export class DocumentVerification extends Model<
  InferAttributes<DocumentVerification>,
  InferCreationAttributes<DocumentVerification>
> {
  declare idDocumentVerification: CreationOptional<string>;
  declare idVerificationIdentite: string;
  declare idFichier: string;
  declare face: Face;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserDocumentVerification(sequelize: Sequelize): void {
  DocumentVerification.init(
    {
      idDocumentVerification: clePrimaire('idDocumentVerification'),
      idVerificationIdentite: identifiant('idVerificationIdentite'),
      idFichier: identifiant('idFichier'),
      face: { type: DataTypes.ENUM(...FACES), allowNull: false },
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'documentsVerification', updatedAt: false },
  );
}

import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class Utilisateur extends Model<InferAttributes<Utilisateur>, InferCreationAttributes<Utilisateur>> {
  declare idUtilisateur: CreationOptional<string>;
  declare prenom: string;
  declare nom: string;
  declare email: string;
  declare dateVerificationEmail: CreationOptional<Date | null>;
  declare telephone: CreationOptional<string | null>;
  declare estNumeroWhatsapp: CreationOptional<boolean>;
  declare idPays: string;
  declare motDePasseHash: string;
  declare dateModificationMotDePasse: CreationOptional<Date | null>;
  declare niveauVerification: CreationOptional<number>;
  declare statut: CreationOptional<'actif' | 'suspendu' | 'ferme'>;
  declare motifSuspension: CreationOptional<string | null>;
  declare codeParrainage: string;
  declare idParrain: CreationOptional<string | null>;
  declare totpSecretChiffre: CreationOptional<Buffer | null>;
  declare dateActivationTotp: CreationOptional<Date | null>;
  declare dernierPasTotp: CreationOptional<string | null>;
  declare exigeCodeNouvelAppareil: CreationOptional<boolean>;
  declare autoriseMultiAppareils: CreationOptional<boolean>;
  declare langue: CreationOptional<string>;
  declare codeDeviseAffichage: CreationOptional<string>;
  declare theme: CreationOptional<'systeme' | 'clair' | 'sombre'>;
  declare dateDerniereConnexion: CreationOptional<Date | null>;
  declare dateFermeture: CreationOptional<Date | null>;
  declare dateInscription: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserUtilisateur(sequelize: Sequelize): void {
  Utilisateur.init(
    {
      idUtilisateur: clePrimaire('idUtilisateur'),
      prenom: { type: DataTypes.STRING(80), allowNull: false },
      nom: { type: DataTypes.STRING(80), allowNull: false },
      email: { type: DataTypes.STRING(190), allowNull: false },
      dateVerificationEmail: DataTypes.DATE(3),
      telephone: DataTypes.STRING(20),
      estNumeroWhatsapp: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      idPays: identifiant('idPays'),
      motDePasseHash: { type: DataTypes.STRING(255), allowNull: false },
      dateModificationMotDePasse: DataTypes.DATE(3),
      niveauVerification: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      statut: { type: DataTypes.ENUM('actif', 'suspendu', 'ferme'), allowNull: false, defaultValue: 'actif' },
      motifSuspension: DataTypes.STRING(255),
      codeParrainage: { type: DataTypes.STRING(16), allowNull: false },
      idParrain: identifiant('idParrain'),
      totpSecretChiffre: DataTypes.BLOB('tiny'),
      dateActivationTotp: DataTypes.DATE(3),
      dernierPasTotp: DataTypes.BIGINT.UNSIGNED,
      exigeCodeNouvelAppareil: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      autoriseMultiAppareils: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      langue: { type: DataTypes.CHAR(2), allowNull: false, defaultValue: 'fr' },
      codeDeviseAffichage: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'USD' },
      theme: { type: DataTypes.ENUM('systeme', 'clair', 'sombre'), allowNull: false, defaultValue: 'systeme' },
      dateDerniereConnexion: DataTypes.DATE(3),
      dateFermeture: DataTypes.DATE(3),
      dateInscription: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'utilisateurs', createdAt: 'dateInscription' },
  );
}

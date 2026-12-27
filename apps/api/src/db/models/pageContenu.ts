import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class PageContenu extends Model<InferAttributes<PageContenu>, InferCreationAttributes<PageContenu>> {
  declare idPageContenu: CreationOptional<string>;
  declare slug: string;
  declare type: 'page' | 'legal' | 'faq';
  declare nomInterne: string;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserPageContenu(sequelize: Sequelize): void {
  PageContenu.init(
    {
      idPageContenu: clePrimaire('idPageContenu'),
      slug: { type: DataTypes.STRING(80), allowNull: false },
      type: { type: DataTypes.ENUM('page', 'legal', 'faq'), allowNull: false },
      nomInterne: { type: DataTypes.STRING(120), allowNull: false },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'pagesContenu' },
  );
}

import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';

export class Verrou extends Model<InferAttributes<Verrou>, InferCreationAttributes<Verrou>> {
  declare code: string;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserVerrou(sequelize: Sequelize): void {
  Verrou.init(
    {
      code: { type: DataTypes.STRING(40), primaryKey: true },
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'verrous', updatedAt: false },
  );
}

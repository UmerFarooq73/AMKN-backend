import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { UserLanguage } from './userLanguage';

export class Language extends Model<InferAttributes<Language>, InferCreationAttributes<Language>> {
  declare languageId?: CreationOptional<number>;
  declare title?: CreationOptional<string>;
  declare language: NonAttribute<UserLanguage>;
}

export function initializeLanguage(sequelize: Sequelize) {
  Language.init(
    {
      languageId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'languages',
      sequelize,
    },
  );
}

export function establishRelationsLanguage() {}

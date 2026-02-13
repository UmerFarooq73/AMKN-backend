import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';

export class Banner extends Model<InferAttributes<Banner>, InferCreationAttributes<Banner>> {
  declare bannerId?: CreationOptional<number>;
  declare title?: string;
  declare imageurl?: string;
  declare language?: string;
}

export function initializeBanner(sequelize: Sequelize) {
  Banner.init(
    {
      bannerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      imageurl: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      language: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'banners',
      sequelize,
    },
  );
}

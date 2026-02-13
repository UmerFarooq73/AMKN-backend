import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional } from 'sequelize';

export class SystemConfiguration extends Model<InferAttributes<SystemConfiguration>, InferCreationAttributes<SystemConfiguration>> {
  declare configId?: CreationOptional<number>;
  declare configKey: string;
  declare value: string;
  declare createdAt?: CreationOptional<Date>;
  declare updatedAt?: CreationOptional<Date>;
}

export function initializeSystemConfiguration(sequelize: Sequelize) {
  SystemConfiguration.init(
    {
      configId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
        field: 'config_id',
      },
      configKey: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        field: 'config_key',
      },
      value: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: 'value',
      },
      createdAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        field: 'created_at',
      },
      updatedAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
        field: 'updated_at',
      },
    },
    {
      underscored: true,
      tableName: 'system_configuration',
      sequelize,
    },
  );
}

import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional } from 'sequelize';

export class DataDeletionRequest extends Model<InferAttributes<DataDeletionRequest>, InferCreationAttributes<DataDeletionRequest>> {
  declare id: CreationOptional<number>;
  declare fullName: string;
  declare address: string;
  declare phoneNumber: string;
  declare email: string;
  declare reason: string;
  declare processedData: string;
  declare signature: string;
}

export function initializeDataDeletionRequest(sequelize: Sequelize) {
  DataDeletionRequest.init(
    {
      id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      fullName: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      address: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      phoneNumber: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      email: {
        type: DataTypes.TEXT,
        allowNull: true,
        validate: {
          isEmail: true,
        },
      },
      reason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      processedData: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      signature: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'data_deletion_requests',
      sequelize,
    },
  );
}

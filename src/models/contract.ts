import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, NonAttribute } from 'sequelize';
import { UserContract } from './userContract';

export class Contract extends Model<InferAttributes<Contract>, InferCreationAttributes<Contract>> {
  declare id?: CreationOptional<number>;
  declare title: string;
  declare version: string;
  declare isActive: boolean;

  // Relation
  declare userContracts?: NonAttribute<UserContract[]>;
}

export function initializeContract(sequelize: Sequelize) {
  Contract.init(
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      title: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      version: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      underscored: true,
      tableName: 'contracts',
      sequelize,
       timestamps: false,
    },
  );
}

export function establishRelationsContract() {
  Contract.hasMany(UserContract, {
    sourceKey: 'id',
    foreignKey: 'contractId',
    as: 'userContracts',
  });
}

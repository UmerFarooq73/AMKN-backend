import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { User } from './user';

export class Role extends Model<InferAttributes<Role>, InferCreationAttributes<Role>> {
  declare roleId?: CreationOptional<number>;
  declare title?: CreationOptional<string>;
  declare role?: NonAttribute<User>;
}

export function initializeRole(sequelize: Sequelize) {
  Role.init(
    {
      roleId: {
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
      tableName: 'roles',
      sequelize,
    },
  );
}

export function establishRelationsRole() {}

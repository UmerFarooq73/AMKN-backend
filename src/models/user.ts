import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Role } from './role';
import { Consultant } from './consultant';
import { UserLanguage } from './userLanguage';
import { Customer } from './customer';

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare userId?: CreationOptional<number>;
  declare status?: CreationOptional<boolean>;
  declare userName?: CreationOptional<string>;
  declare email?: string;
  declare loginWith?: string;
  declare countryCode?: string;
  declare firstName: string;
  declare lastName: string;
  declare password: string;
  declare isDeleted?: CreationOptional<boolean>;
  declare phoneNumber?: CreationOptional<string>;
  declare roleId?: ForeignKey<Role['roleId']>;
  declare role?: NonAttribute<Role>;
  declare isLogin?: CreationOptional<boolean>;
  declare isNotification?: CreationOptional<boolean>;
  declare lastLogin: string | Date;
  declare user?: NonAttribute<Consultant>;
  declare user_1: NonAttribute<UserLanguage>;
  declare resetToken?: CreationOptional<string | null>;
  declare resetTokenExpiry?: CreationOptional<Date | null>;
  declare currentLanguage?: string;
  declare firebaseKey?: string;

}

export function initializeUser(sequelize: Sequelize) {
  User.init(
    {
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      status: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: true,
      },
      userName: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: true,
      },
      email: {
        type: DataTypes.STRING,
        unique: false,
      },
      firstName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      lastName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      password: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      phoneNumber: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: false,
      },
      countryCode: {
        type: DataTypes.STRING,
        allowNull: true,
        unique: false,
      },
      roleId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      isLogin: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: false,
      },
      isNotification: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: true,
      },
      lastLogin: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      resetToken: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      loginWith: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      resetTokenExpiry: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      currentLanguage: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      isDeleted: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: false,
      },
      firebaseKey: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    },
    {
      underscored: true,
      tableName: 'users',
      sequelize,
    },
  );
}

export function establishRelationsUser() {
  // RoleId fieldType.code : AAA ONETOMANY

  User.belongsTo(Role, {
    foreignKey: 'roleId',
    as: 'role',
  });

  Role.hasMany(User, {
    sourceKey: 'roleId',
    foreignKey: 'roleId',
    as: 'users',
  });
}

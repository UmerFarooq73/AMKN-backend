import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { User } from './user';
import { Booking } from './booking';
import { WalletTransaction } from './walletTransaction';

export class Customer extends Model<InferAttributes<Customer>, InferCreationAttributes<Customer>> {
  declare customerId?: CreationOptional<number>;
  declare accountType: string;
  declare userId?: ForeignKey<User['userId']>;
  declare user?: NonAttribute<User>;
  declare image?: CreationOptional<string>;
  declare dob?: CreationOptional<Date>;
  declare country?: CreationOptional<string>;
  declare firebaseKey?: CreationOptional<string>;
  declare customer: NonAttribute<Booking>;
  declare customer_1?: NonAttribute<WalletTransaction>;
  declare isFirstBookingDiscountApplied?: CreationOptional<boolean>;
  declare isBlocked?: CreationOptional<boolean>;
}

export function initializeCustomer(sequelize: Sequelize) {
  Customer.init(
    {
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      accountType: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      image: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      dob: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      country: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      firebaseKey: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      isFirstBookingDiscountApplied: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      isBlocked: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
    },
    {
      underscored: true,
      tableName: 'customers',
      sequelize,
    },
  );
}

export function establishRelationsCustomer() {
  // UserId fieldType.code : AAA ONETOMANY

  Customer.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
  });

  User.hasMany(Customer, {
    sourceKey: 'userId',
    foreignKey: 'userId',
    as: 'customers',
  });
}

import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Customer } from './customer';
import { Booking } from './booking';
import { Consultant } from './consultant';

export class WalletTransaction extends Model<InferAttributes<WalletTransaction>, InferCreationAttributes<WalletTransaction>> {
  declare walletTransactionId?: CreationOptional<number>;
  declare action: string;
  declare customerId?: ForeignKey<Customer['customerId']>;
  declare customer?: NonAttribute<Customer>;
  declare bookingId?: ForeignKey<Booking['bookingId']>;
  declare booking?: NonAttribute<Booking>;
  declare consultantId?: ForeignKey<Consultant['consultantId']>;
  declare consultant?: NonAttribute<Consultant>;
  declare comment?: CreationOptional<string>;
  declare status?: CreationOptional<string>;
  declare amount: number;
}

export function initializeWalletTransaction(sequelize: Sequelize) {
  WalletTransaction.init(
    {
      walletTransactionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      action: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      bookingId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      comment: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      amount: {
        type: DataTypes.DECIMAL,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'wallet_transactions',
      sequelize,
    },
  );
}

export function establishRelationsWalletTransaction() {
  // BookingId fieldType.code : AAA ONETOMANY

  WalletTransaction.belongsTo(Booking, {
    foreignKey: 'bookingId',
    as: 'booking',
  });

  Booking.hasMany(WalletTransaction, {
    sourceKey: 'bookingId',
    foreignKey: 'bookingId',
    as: 'walletTransactions',
  });

  // CustomerId fieldType.code : AAA ONETOMANY

  WalletTransaction.belongsTo(Customer, {
    foreignKey: 'customerId',
    as: 'customer',
  });

  Customer.hasMany(WalletTransaction, {
    sourceKey: 'customerId',
    foreignKey: 'customerId',
    as: 'walletTransactions',
  });

  // ConsultantId fieldType.code : AAA ONETOMANY

  WalletTransaction.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });

  Consultant.hasMany(WalletTransaction, {
    sourceKey: 'consultantId',
    foreignKey: 'consultantId',
    as: 'walletTransactions',
  });
}

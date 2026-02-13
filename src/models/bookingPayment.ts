import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Booking } from './booking'; // Import Booking model
import { Customer } from './customer'; // Import Customer model

export class BookingPayment extends Model<InferAttributes<BookingPayment>, InferCreationAttributes<BookingPayment>> {
  declare paymentId?: CreationOptional<number>;
  declare bookingId?: ForeignKey<Booking['bookingId']>;
  declare customerId: ForeignKey<Customer['customerId']>;
  declare paymentMethod: string;
  declare amount: number;
  declare status: string;
  declare transactionId: string;
  declare currency: string;
  declare sourceType: string; // New field for payment type (e.g., 'creditcard')
  declare sourceCompany: string; // New field for company (e.g., 'visa')
  declare sourceName: string;
  declare paymentType: string;
}

export function initializeBookingPayment(sequelize: Sequelize) {
  BookingPayment.init(
    {
      paymentId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      bookingId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: true, // Specify action on delete
      },
      paymentMethod: {
        type: DataTypes.STRING(50),
        allowNull: false,
      },
      amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
      },
      paymentType: {
        //refund,payment
        type: DataTypes.STRING(20), // You can adjust the size as needed
        allowNull: false, // If paymentType is required
      },
      transactionId: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      currency: {
        type: DataTypes.STRING(10), // Typically, currency codes are 3 characters (ISO 4217)
        allowNull: true,
      },
      sourceType: {
        type: DataTypes.STRING(20), // For example, 'creditcard'
        allowNull: true,
      },
      sourceCompany: {
        type: DataTypes.STRING(20), // For example, 'visa'
        allowNull: true,
      },
      sourceName: {
        type: DataTypes.STRING(100), // For example, cardholder's name
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'booking_payments',
      sequelize,
      timestamps: true,
    },
  );
}

export function establishRelationsBookingPayment() {
  BookingPayment.belongsTo(Booking, {
    foreignKey: 'bookingId',
    as: 'booking',
  });

  Booking.hasMany(BookingPayment, {
    sourceKey: 'bookingId',
    foreignKey: 'bookingId',
    as: 'payments',
  });

  BookingPayment.belongsTo(Customer, {
    foreignKey: 'customerId',
    as: 'customer',
  });

  Customer.hasMany(BookingPayment, {
    sourceKey: 'customerId',
    foreignKey: 'customerId',
    as: 'payments',
  });
}

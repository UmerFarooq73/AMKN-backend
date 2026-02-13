import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Booking } from './booking';

export class BookingStatusHistory extends Model<InferAttributes<BookingStatusHistory>, InferCreationAttributes<BookingStatusHistory>> {
  declare bookingStatusHistoryId?: CreationOptional<number>;
  declare bookingId?: ForeignKey<Booking['bookingId']>;
  declare booking?: NonAttribute<Booking>;
  declare comment?: CreationOptional<string>;
  declare status: string;
}

export function initializeBookingStatusHistory(sequelize: Sequelize) {
  BookingStatusHistory.init(
    {
      bookingStatusHistoryId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      bookingId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      comment: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'booking_status_histories',
      sequelize,
    },
  );
}

export function establishRelationsBookingStatusHistory() {
  // BookingId fieldType.code : AAA ONETOMANY

  BookingStatusHistory.belongsTo(Booking, {
    foreignKey: 'bookingId',
    as: 'booking',
  });

  Booking.hasMany(BookingStatusHistory, {
    sourceKey: 'bookingId',
    foreignKey: 'bookingId',
    as: 'bookingStatusHistories',
  });
}

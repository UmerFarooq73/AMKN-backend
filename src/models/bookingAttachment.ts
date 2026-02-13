import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Booking } from './booking'; // Import Booking model
import { Customer } from './customer'; // Import Customer model

export class BookingAttachment extends Model<InferAttributes<BookingAttachment>, InferCreationAttributes<BookingAttachment>> {
  declare attachmentId?: CreationOptional<number>;
  declare bookingId: ForeignKey<Booking['bookingId']>;
  declare filename: string;
  declare filePath: string;
  declare mimeType: string;
  declare size: number; // Size in bytes
  declare createdAt?: CreationOptional<Date>;
  declare updatedAt?: CreationOptional<Date>;
}

export function initializeAttachment(sequelize: Sequelize) {
  BookingAttachment.init(
    {
      attachmentId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      bookingId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      filename: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      filePath: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      mimeType: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      size: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    },
    {
      underscored: true,
      tableName: 'booking_attachments',
      sequelize,
    },
  );
}

export function establishRelationsBookingAttachment() {
  BookingAttachment.belongsTo(Booking, {
    foreignKey: 'bookingId',
    as: 'booking',
  });

  Booking.hasMany(BookingAttachment, {
    sourceKey: 'bookingId',
    foreignKey: 'bookingId',
    as: 'attachments',
  });
}

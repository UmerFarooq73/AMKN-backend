import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Booking } from './booking';

export class BookingReportAttachment extends Model<InferAttributes<BookingReportAttachment>, InferCreationAttributes<BookingReportAttachment>> {
  declare bookingReportAttachmentId?: CreationOptional<number>;
  declare bookingId: ForeignKey<Booking['bookingId']>;
  declare fileUrl: string;
  declare booking?: NonAttribute<Booking>;
}

export function initializeBookingReportAttachment(sequelize: Sequelize) {
  BookingReportAttachment.init(
    {
      bookingReportAttachmentId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      bookingId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      fileUrl: {
        type: DataTypes.STRING,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'booking_report_attachments',
      sequelize,
    },
  );
}

export function establishRelationsBookingReportAttachment() {
  BookingReportAttachment.belongsTo(Booking, {
    foreignKey: 'bookingId',
    as: 'booking',
  });

  Booking.hasMany(BookingReportAttachment, {
    sourceKey: 'bookingId',
    foreignKey: 'bookingId',
    as: 'bookingReportAttachments',
  });
}

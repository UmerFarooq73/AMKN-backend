import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Customer } from './customer';
import { Consultant } from './consultant';
import { BookingStatusHistory } from './bookingStatusHistory';
import { WalletTransaction } from './walletTransaction';
import { User } from './user';

export class Booking extends Model<InferAttributes<Booking>, InferCreationAttributes<Booking>> {
  declare bookingId?: CreationOptional<number>;
  declare incrementId: string;
  declare status: string;
  declare customerUserId: ForeignKey<User['userId']>;
  declare consultantUserId: ForeignKey<User['userId']>;
  declare customerId: ForeignKey<Customer['customerId']>;
  declare customer: NonAttribute<Customer>;
  declare consultantId: ForeignKey<Consultant['consultantId']>;
  declare bidId?: CreationOptional<number>; 
    declare jobId?: CreationOptional<number>; 
  declare durationMinutes?: CreationOptional<number>;
  declare consultant: NonAttribute<Consultant>;
  declare consultantFee: number;
  declare discountAmount?: CreationOptional<number>;
  declare platformFee: number;
  declare customerUserName: string;
  declare consultantUserName: string;
  declare customerName: string;
  declare consultantName: string;
  declare industryName: string;
  declare notes: string;
  declare vat: number;
  declare updatedAt?: Date;
  declare createdAt: Date;
  declare grandTotal: number;
  declare totalPaid: number;
  declare totalRefunded?: CreationOptional<number>;
  declare startTime: Date;
  declare endTime: Date;
  declare isVideo?: CreationOptional<boolean>;
  declare isRescheduled?: CreationOptional<boolean>;
  declare booking?: NonAttribute<BookingStatusHistory>;
  declare booking_1?: NonAttribute<WalletTransaction>;
  declare reminderSent?: CreationOptional<boolean>;
  declare isSessionStarted?: CreationOptional<boolean>;
}

export function initializeBooking(sequelize: Sequelize) {
  Booking.init(
    {
      bookingId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      incrementId: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      customerUserName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      customerUserId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      consultantUserId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
          bidId: { 
          type: DataTypes.INTEGER,
          allowNull: true,
          field: 'bid_id',
        },
        jobId: { 
          type: DataTypes.INTEGER,
          allowNull: true,
          field: 'job_id',
        },
    durationMinutes: { 
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'duration_minutes',
    },
      consultantUserName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      customerName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      consultantName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      industryName: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },

      platformFee: {
        type: DataTypes.DECIMAL,
        allowNull: true,
      },
      vat: {
        type: DataTypes.DECIMAL,
        allowNull: false,
      },
      grandTotal: {
        type: DataTypes.DECIMAL,
        allowNull: false,
      },
      totalPaid: {
        type: DataTypes.DECIMAL,
        allowNull: false,
      },
      totalRefunded: {
        type: DataTypes.DECIMAL,
        allowNull: true,
        defaultValue: 0.0,
      },
      startTime: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      endTime: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      isVideo: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: false,
      },
      isRescheduled: {
        type: DataTypes.BOOLEAN,
        allowNull: true,
        defaultValue: false,
      },
      updatedAt: {
  type: DataTypes.DATE,
  allowNull: false,
},
      discountAmount: {
        type: DataTypes.DECIMAL,
        allowNull: true,
      },
      notes: {
        type: DataTypes.STRING(2047),
        allowNull: true,
      },
      consultantFee: {
        type: DataTypes.DECIMAL,
        allowNull: false,
      },
      isSessionStarted: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'bookings',
      sequelize,
      timestamps: true,
    },
  );
}

export function establishRelationsBooking() {
  const { ConsultantBid } = require('./consultantBid');
  const { JobPosting } = require('./jobPosting');

  Booking.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });

  Consultant.hasMany(Booking, {
    sourceKey: 'consultantId',
    foreignKey: 'consultantId',
    as: 'bookings',
  });

  // CustomerId fieldType.code : AAA ONETOMANY

  Booking.belongsTo(Customer, {
    foreignKey: 'customerId',
    as: 'customer',
  });

  Customer.hasMany(Booking, {
    sourceKey: 'customerId',
    foreignKey: 'customerId',
    as: 'bookings',
  });
  
  Booking.belongsTo(ConsultantBid, {
    foreignKey: 'bidId',
    as: 'bid',
  });

  Booking.belongsTo(JobPosting, {
    foreignKey: 'jobId',
    as: 'jobPosting',
  });
}

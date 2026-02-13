import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Consultant } from './consultant';
import { Customer } from './customer';
import { Booking } from './booking';

export class Rating extends Model<InferAttributes<Rating>, InferCreationAttributes<Rating>> {
  declare ratingId?: CreationOptional<number>;
  declare consultantId: ForeignKey<Consultant['consultantId']>;
  declare consultant: NonAttribute<Consultant>;
  declare customerId: ForeignKey<Customer['customerId']>;
  declare bookingId: ForeignKey<Booking['bookingId']>;
  declare customer: NonAttribute<Customer>;
  declare rating: number;
  declare comment?: CreationOptional<string>;
}

export function initializeRating(sequelize: Sequelize) {
  Rating.init(
    {
      ratingId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      bookingId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      rating: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      comment: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'ratings',
      sequelize,
    },
  );
}

export function establishRelationsRating() {
  // CustomerId fieldType.code : AAA ONETOMANY

  Rating.belongsTo(Customer, {
    foreignKey: 'customerId',
    as: 'customer',
  });

  Customer.hasMany(Rating, {
    sourceKey: 'customerId',
    foreignKey: 'customerId',
    as: 'ratings',
  });

  // ConsultantId fieldType.code : AAA ONETOMANY

  Rating.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });

  Consultant.hasMany(Rating, {
    sourceKey: 'consultantId',
    foreignKey: 'consultantId',
    as: 'ratings',
  });

  Rating.belongsTo(Booking, {
    foreignKey: 'bookingId',
    as: 'booking',
  });

  Booking.hasMany(Rating, {
    sourceKey: 'bookingId',
    foreignKey: 'bookingId',
    as: 'ratings',
  });
}

import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey } from 'sequelize';
import { Booking } from './booking';

export class Escrow extends Model<InferAttributes<Escrow>, InferCreationAttributes<Escrow>> {
  declare escrowId?: CreationOptional<number>;
  declare bookingId?: ForeignKey<Booking['bookingId']>;
  declare onHold: boolean;
  declare reported: boolean;
  declare releaseDate?: Date;
}

export function initializeEscrow(sequelize: Sequelize) {
  Escrow.init(
    {
      escrowId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      bookingId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      onHold: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      reported: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      releaseDate: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'escrows',
      sequelize,
    },
  );
}

export function establishRelationsEscrow() {
  Escrow.belongsTo(Booking, {
    foreignKey: 'bookingId',
    as: 'booking',
  });

  Booking.hasOne(Escrow, {
    sourceKey: 'bookingId',
    foreignKey: 'bookingId',
    as: 'escrow',
  });
}

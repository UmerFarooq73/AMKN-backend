import { CreationOptional, DataTypes, ForeignKey, InferAttributes, InferCreationAttributes, Model, Sequelize } from 'sequelize';
import { Consultant } from './consultant';

export class WithdrawRequest extends Model<InferAttributes<WithdrawRequest>, InferCreationAttributes<WithdrawRequest>> {
  declare withdrawRequestId?: CreationOptional<number>;
  declare consultantId?: ForeignKey<Consultant['consultantId']>;
  declare amount: number;
  declare status: 'pending' | 'approved' | 'rejected';
  declare comment?: string;
  declare screenShot?: string;
  declare createdAt?: CreationOptional<Date>;
}

export function initializeWithdrawRequest(sequelize: Sequelize) {
  WithdrawRequest.init(
    {
      withdrawRequestId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      amount: {
        type: DataTypes.DECIMAL,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('pending', 'approved', 'rejected'),
        allowNull: false,
        defaultValue: 'pending',
      },
      comment: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      screenShot: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      createdAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },

    {
      underscored: true,
      tableName: 'withdraw_requests',
      sequelize,
    },
  );
}

export function establishRelationsWithdrawRequest() {
  WithdrawRequest.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });

  Consultant.hasMany(WithdrawRequest, {
    sourceKey: 'consultantId',
    foreignKey: 'consultantId',
    as: 'withdrawRequests',
  });
}

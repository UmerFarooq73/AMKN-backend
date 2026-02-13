import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';

export class OtpCode extends Model<InferAttributes<OtpCode>, InferCreationAttributes<OtpCode>> {
  declare otpCodeId?: CreationOptional<number>;
  declare phoneNumber?: CreationOptional<string>;
  declare email?: CreationOptional<string>;
  declare otpCode?: CreationOptional<string>;
  declare expireAt: string | Date;
}

export function initializeOtpCode(sequelize: Sequelize) {
  OtpCode.init(
    {
      otpCodeId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      phoneNumber: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      email: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      otpCode: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      expireAt: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'otp_codes',
      sequelize,
    },
  );
}

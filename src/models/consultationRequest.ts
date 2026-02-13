import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Service } from './service';
import { Customer } from './customer';

export class ConsultationRequest extends Model<InferAttributes<ConsultationRequest>, InferCreationAttributes<ConsultationRequest>> {
  declare requestId?: CreationOptional<number>;
  declare serviceId?: ForeignKey<Service['serviceId']>;
  declare industryId?: ForeignKey<Service['serviceId']>;
  declare customerId?: ForeignKey<Customer['customerId']>;
  declare startDate?: CreationOptional<Date>;
  declare endDate?: CreationOptional<Date>;
  declare description?: CreationOptional<string>;
  declare status: string;
  declare createdAt?: CreationOptional<Date>;
  declare updatedAt?: CreationOptional<Date>;
  declare service?: NonAttribute<Service>;
  declare customer?: NonAttribute<Customer>;
}

export function initializeConsultationRequest(sequelize: Sequelize) {
  ConsultationRequest.init(
    {
      requestId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      startDate: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      endDate: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      status: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'pending',
      },
      createdAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      updatedAt: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      underscored: true,
      tableName: 'consultation_requests',
      sequelize,
    },
  );
}

export function establishRelationsConsultationRequest() {
  ConsultationRequest.belongsTo(Customer, {
    foreignKey: 'customerId',
    as: 'customer',
  });

  Customer.hasMany(ConsultationRequest, {
    sourceKey: 'customerId',
    foreignKey: 'customerId',
    as: 'consultationRequests',
  });
}

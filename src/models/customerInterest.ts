import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Customer } from './customer';
import { Service } from './service';

export class CustomerInterest extends Model<InferAttributes<CustomerInterest>, InferCreationAttributes<CustomerInterest>> {
  declare customerInterestId?: CreationOptional<number>;
  declare customerId: ForeignKey<Customer['customerId']>;
  declare customer: NonAttribute<Customer>;
  declare serviceId: ForeignKey<Service['serviceId']>;
  declare service: NonAttribute<Service>;
}

export function initializeCustomerInterest(sequelize: Sequelize) {
  CustomerInterest.init(
    {
      customerInterestId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      customerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      serviceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'customer_interests',
      sequelize,
    },
  );
}

export function establishRelationsCustomerInterest() {
  // CustomerId fieldType.code : AAA ONETOMANY

  CustomerInterest.belongsTo(Customer, {
    foreignKey: 'customerId',
    as: 'customer',
  });

  Customer.hasMany(CustomerInterest, {
    sourceKey: 'customerId',
    foreignKey: 'customerId',
    as: 'customerInterests',
  });

  // ServiceId fieldType.code : AAA ONETOMANY

  CustomerInterest.belongsTo(Service, {
    foreignKey: 'serviceId',
    as: 'service',
  });

  Service.hasMany(CustomerInterest, {
    sourceKey: 'serviceId',
    foreignKey: 'serviceId',
    as: 'customerInterests',
  });
}

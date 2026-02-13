import { CreationOptional, DataTypes, ForeignKey, InferAttributes, InferCreationAttributes, Model, NonAttribute, Sequelize } from 'sequelize';
import { Consultant } from './consultant';
import { Service } from './service';

export class ConsultantService extends Model<InferAttributes<ConsultantService>, InferCreationAttributes<ConsultantService>> {
  declare consultantServiceId?: CreationOptional<number>;
  declare serviceId: ForeignKey<Service['serviceId']>;
  declare service: NonAttribute<Service>;
  declare consultantId: ForeignKey<Consultant['consultantId']>;
  declare consultant: NonAttribute<Consultant>;
   declare industryName?: NonAttribute<string>;
  
}

export function initializeConsultantService(sequelize: Sequelize) {
  ConsultantService.init(
    {
      consultantServiceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      serviceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'consultant_services',
      sequelize,
    },
  );
}

export function establishRelationsConsultantService() {
  // ServiceId fieldType.code : AAA ONETOMANY

  ConsultantService.belongsTo(Service, {
    foreignKey: 'serviceId',
    as: 'service',
  });

  Service.hasMany(ConsultantService, {
    sourceKey: 'serviceId',
    foreignKey: 'serviceId',
    as: 'consultantServices',
  });

  // ConsultantId fieldType.code : AAA ONETOMANY

  ConsultantService.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });

  Consultant.hasMany(ConsultantService, {
    sourceKey: 'consultantId',
    foreignKey: 'consultantId',
    as: 'services',
  });
}

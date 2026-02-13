import { Sequelize, Model, DataTypes, ForeignKey, InferAttributes, InferCreationAttributes, CreationOptional } from 'sequelize';
import { Service } from './service';
import { ConsultationRequest } from './consultationRequest';

export class ConsultationConsultantRequirement extends Model<InferAttributes<ConsultationConsultantRequirement>, InferCreationAttributes<ConsultationConsultantRequirement>> {
  declare requirementId?: CreationOptional<number>;
  declare consultationRequestId: ForeignKey<ConsultationRequest['requestId']>;
  declare industryId: ForeignKey<Service['serviceId']>;
  declare serviceId: ForeignKey<Service['serviceId']>;
}

export function initializeConsultationConsultantRequirement(sequelize: Sequelize) {
  ConsultationConsultantRequirement.init(
    {
      requirementId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      consultationRequestId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      industryId: {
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
      tableName: 'consultation_consultant_requirements',
      sequelize,
    },
  );
}

export function establishRelationsConsultationConsultantRequirement() {
  ConsultationConsultantRequirement.belongsTo(ConsultationRequest, {
    foreignKey: 'consultationRequestId',
    as: 'consultationRequest',
  });

  ConsultationRequest.hasMany(ConsultationConsultantRequirement, {
    sourceKey: 'requestId',
    foreignKey: 'consultationRequestId',
    as: 'consultantRequirements',
  });

  ConsultationConsultantRequirement.belongsTo(Service, {
    foreignKey: 'industryId',
    as: 'industry',
  });

  ConsultationConsultantRequirement.belongsTo(Service, {
    foreignKey: 'serviceId',
    as: 'service',
  });
}

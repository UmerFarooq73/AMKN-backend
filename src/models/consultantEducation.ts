import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey } from 'sequelize';
import { Consultant } from './consultant';

export class ConsultantEducation extends Model<InferAttributes<ConsultantEducation>, InferCreationAttributes<ConsultantEducation>> {
  declare educationId: CreationOptional<number>;
  declare degree: string;
  declare institution: string;
  declare file_path?: CreationOptional<string>;
  declare consultantId: ForeignKey<Consultant['consultantId']>;
}

export function initializeConsultantEducation(sequelize: Sequelize) {
  ConsultantEducation.init(
    {
      educationId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      degree: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      institution: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      file_path: {
        type: DataTypes.TEXT,
        allowNull: true, // Optional field
      },
    },
    {
      underscored: true,
      tableName: 'consultant_education',
      sequelize,
    },
  );
}

export function establishRelationsConsultantEducation() {
  Consultant.hasMany(ConsultantEducation, {
    foreignKey: 'consultantId',
    as: 'educations',
  });

  ConsultantEducation.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });
}

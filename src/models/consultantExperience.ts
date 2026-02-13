import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey } from 'sequelize';
import { Consultant } from './consultant';

export class ConsultantExperience extends Model<InferAttributes<ConsultantExperience>, InferCreationAttributes<ConsultantExperience>> {
  declare experienceId: CreationOptional<number>;
  declare role: string;
  declare company: string;
  declare yearsOfExperience?: CreationOptional<number>; // New field for years of experience
  declare description?: CreationOptional<string>;
  declare file_path?: CreationOptional<string>; // New field for file path
  declare consultantId: ForeignKey<Consultant['consultantId']>;
}

export function initializeConsultantExperience(sequelize: Sequelize) {
  ConsultantExperience.init(
    {
      experienceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      role: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      company: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      yearsOfExperience: {
        type: DataTypes.INTEGER,
        allowNull: true, // Optional, can be calculated from start and end dates
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true, // Optional field for job description
      },
      file_path: {
        type: DataTypes.TEXT,
        allowNull: true, // Optional field for the document path
      },
      consultantId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      underscored: true,
      tableName: 'consultant_experience',
      sequelize,
    },
  );
}

export function establishRelationsConsultantExperience() {
  Consultant.hasMany(ConsultantExperience, {
    foreignKey: 'consultantId',
    as: 'experiences',
  });

  ConsultantExperience.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });
}

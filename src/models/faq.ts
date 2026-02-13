import { Sequelize, Model, DataTypes, ForeignKey, InferAttributes, InferCreationAttributes, CreationOptional } from 'sequelize';
import { Role } from './role';

export class FAQ extends Model<InferAttributes<FAQ>, InferCreationAttributes<FAQ>> {
  declare faqId?: CreationOptional<number>;
  declare question: string;
  declare answer: string;
  declare questionAr: string;
  declare answerAr: string;
  declare roleId?: ForeignKey<Role['roleId']>;
}

export function initializeFAQ(sequelize: Sequelize) {
  FAQ.init(
    {
      faqId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        autoIncrement: true,
      },
      question: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      answer: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      questionAr: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      answerAr: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      roleId: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
    },
    {
      underscored: true,
      tableName: 'faqs',
      sequelize,
    },
  );
}

export function establishRelationsFAQ() {
  // FAQ belongs to Role
  FAQ.belongsTo(Role, {
    foreignKey: 'roleId',
    as: 'role',
  });
  Role.hasMany(FAQ, {
    sourceKey: 'roleId',
    foreignKey: 'roleId',
    as: 'faqs',
  });
}

import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { User } from './user';
import { Service } from './service';

export class JobPosting extends Model<InferAttributes<JobPosting>, InferCreationAttributes<JobPosting>> {
  declare jobId?: CreationOptional<number>;
  declare consulteeId?: ForeignKey<User['userId']>;
  declare serviceId?: ForeignKey<Service['serviceId']>;
  declare title?: CreationOptional<string>;
  declare description?: CreationOptional<string>;
  declare budgetMin?: CreationOptional<number>;
  declare budgetMax?: CreationOptional<number>;
  declare requiredSkills?: CreationOptional<string>;
 declare proposedStartTime: Date | null;
  declare proposedEndTime: Date | null;
  declare status?: CreationOptional<'open' | 'in_progress' | 'completed' | 'cancelled'>;
  declare selectedBidId?: CreationOptional<number>;
  declare validUntil?: CreationOptional<Date>;
  declare createdAt?: CreationOptional<Date>;
  declare updatedAt?: CreationOptional<Date>;

  declare consultee?: NonAttribute<User>;
  declare service?: NonAttribute<Service>;
}

export function initializeJobPosting(sequelize: Sequelize) {
  JobPosting.init(
    {
      jobId: { 
        type: DataTypes.INTEGER, 
        primaryKey: true, 
        autoIncrement: true,
        field: 'job_id'
      },
      consulteeId: { 
        type: DataTypes.INTEGER, 
        allowNull: false,
        field: 'consultee_id'
      },
      serviceId: { 
        type: DataTypes.INTEGER, 
        allowNull: true,
        field: 'service_id'
      },
      title: { 
        type: DataTypes.STRING(255), 
        allowNull: false 
      },
      description: { 
        type: DataTypes.TEXT, 
        allowNull: false 
      },
      budgetMin: { 
        type: DataTypes.INTEGER, 
        allowNull: true,
        field: 'budget_min'
      },
      budgetMax: { 
        type: DataTypes.INTEGER, 
        allowNull: true,
        field: 'budget_max'
      },
          proposedStartTime: { type: DataTypes.DATE, allowNull: true },
          proposedEndTime: { type: DataTypes.DATE, allowNull: true },

      requiredSkills: { 
        type: DataTypes.TEXT, 
        allowNull: true,
        field: 'required_skills'
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'open',
        validate: {
          isIn: [['open', 'in_progress', 'completed', 'cancelled']]
        }
      },
      selectedBidId: { 
        type: DataTypes.INTEGER, 
        allowNull: true,
        field: 'selected_bid_id'
      },
      validUntil: { 
        type: DataTypes.DATE, 
        allowNull: true,
        field: 'valid_until'
      },
      createdAt: { 
        type: DataTypes.DATE, 
        allowNull: false, 
        defaultValue: DataTypes.NOW,
        field: 'created_at'
      },
      updatedAt: { 
        type: DataTypes.DATE, 
        allowNull: false, 
        defaultValue: DataTypes.NOW,
        field: 'updated_at'
      },
    },
    {
      tableName: 'job_postings',
      sequelize,
      underscored: true,
      timestamps: true,
    }
  );
}

export function establishRelationsJobPosting() {
  JobPosting.belongsTo(User, {
    foreignKey: 'consulteeId',
    as: 'consultee',
  });

  JobPosting.belongsTo(Service, {
    foreignKey: 'serviceId',
    as: 'service',
  });
}
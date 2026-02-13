import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { Consultant } from './consultant';
import { User } from './user';
import { JobPosting } from './jobPosting';

export class ConsultantBid extends Model<InferAttributes<ConsultantBid>, InferCreationAttributes<ConsultantBid>> {
  declare bidId?: CreationOptional<number>;
  declare jobId?: ForeignKey<JobPosting['jobId']>;
  declare consultantId?: ForeignKey<Consultant['consultantId']>;
  declare proposedFee?: CreationOptional<number>;
  declare coverLetter?: CreationOptional<string>;
   declare proposedStartTime?: CreationOptional<Date>;
  declare proposedEndTime?: CreationOptional<Date>;
  declare status?: CreationOptional<'submitted' | 'accepted' | 'rejected' | 'withdrawn'>;
  declare createdAt?: CreationOptional<Date>;
  declare updatedAt?: CreationOptional<Date>;

  declare jobPosting?: NonAttribute<JobPosting>;
  declare consultant?: NonAttribute<Consultant>;
}

export function initializeConsultantBid(sequelize: Sequelize) {
  ConsultantBid.init(
    {
      bidId: { 
        type: DataTypes.INTEGER, 
        primaryKey: true, 
        autoIncrement: true,
        field: 'bid_id'  // ✅ Explicit mapping
      },
      jobId: { 
        type: DataTypes.INTEGER, 
        allowNull: false,
        field: 'job_id'  // ✅ Explicit mapping
      },
      consultantId: { 
        type: DataTypes.INTEGER, 
        allowNull: false,
        field: 'consultant_id'  // ✅ Explicit mapping
      },
      proposedFee: { 
        type: DataTypes.DECIMAL(10, 2), 
        allowNull: false,
        field: 'proposed_fee'  // ✅ Explicit mapping
      },
      coverLetter: { 
        type: DataTypes.TEXT, 
        allowNull: true,
        field: 'cover_letter'  // ✅ Explicit mapping
      },
       proposedStartTime: { type: DataTypes.DATE, allowNull: true, field: 'proposed_start_time' },
      proposedEndTime: { type: DataTypes.DATE, allowNull: true, field: 'proposed_end_time' },
status: {
  type: DataTypes.STRING(20),
  allowNull: false,
  defaultValue: 'submitted',
  validate: {
    isIn: [['submitted','accepted','rejected','withdrawn']]
  }
},
      createdAt: { 
        type: DataTypes.DATE, 
        allowNull: false, 
        defaultValue: DataTypes.NOW,
        field: 'created_at'  // ✅ Explicit mapping
      },
      updatedAt: { 
        type: DataTypes.DATE, 
        allowNull: false, 
        defaultValue: DataTypes.NOW,
        field: 'updated_at'  // ✅ Explicit mapping
      },
    },
    {
      tableName: 'consultant_bids',
      sequelize,
      underscored: true,
      timestamps: true,  // ✅ CRITICAL - enables auto timestamp management
    }
  );
}

export function establishRelationsConsultantBid() {
  ConsultantBid.belongsTo(JobPosting, {
    foreignKey: 'jobId',
    as: 'jobPosting',
  });

  ConsultantBid.belongsTo(Consultant, {
    foreignKey: 'consultantId',
    as: 'consultant',
  });
  
  // Reverse relations
  JobPosting.hasMany(ConsultantBid, {
    sourceKey: 'jobId',
    foreignKey: 'jobId',
    as: 'bids',
  });
  
  Consultant.hasMany(ConsultantBid, {
    sourceKey: 'consultantId',
    foreignKey: 'consultantId',
    as: 'bids',
  });
}
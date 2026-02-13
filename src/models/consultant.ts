import { Sequelize, Model, DataTypes, InferAttributes, InferCreationAttributes, CreationOptional, ForeignKey, NonAttribute } from 'sequelize';
import { User } from './user';
import { Booking } from './booking';
import { WalletTransaction } from './walletTransaction';
import { WithdrawRequest } from './withDrawRequest';
import { UserContract } from './userContract';
import { ConsultantService } from './consultantService';

export class Consultant extends Model<InferAttributes<Consultant>, InferCreationAttributes<Consultant>> {
  declare consultantId?: CreationOptional<number>;
  declare gender?: CreationOptional<string>;
  declare phoneNumber?: CreationOptional<string>;
  declare countryCode?: CreationOptional<string>;
  declare country?: CreationOptional<string>;
  declare dateOfBirth?: CreationOptional<Date>;
  declare profession?: CreationOptional<string>;
  declare description?: CreationOptional<string>;
  declare education?: CreationOptional<string>;
  declare resume?: CreationOptional<string>;
  declare agreeToTerms?: CreationOptional<boolean>;
  declare userId?: ForeignKey<User['userId']>;
  declare user?: NonAttribute<User>;
  declare consultationFee?: CreationOptional<number>;
  declare slotDuration?: CreationOptional<number>;
  declare firebaseKey?: CreationOptional<string>;
  declare bankAccountName?: CreationOptional<string>;
  declare contractStatus?: CreationOptional<'not_signed' | 'signed' | null>; 
  declare accountTitle?: CreationOptional<string>;
  declare accountNumber?: CreationOptional<string>;
  declare headLine?: CreationOptional<string>;
  declare image?: CreationOptional<string>;
  declare industryName?: CreationOptional<string>;
  declare platformFee?: CreationOptional<number>;
  declare walletAmount?: CreationOptional<number>;
  declare status?: CreationOptional<boolean>;
  declare approvalStatus?: CreationOptional<'pending' | 'approved' | 'rejected'|'incomplete'>;
  declare workingDays?: CreationOptional<string>;

  // associations
  declare consultantBookings?: NonAttribute<Booking>;
  declare consultantWalletTransactions?: NonAttribute<WalletTransaction>;
  declare workingHours?: NonAttribute<ConsultantWorkingHours[]>;
  declare consultantServices?: NonAttribute<ConsultantService[]>;
  declare contracts?: NonAttribute<UserContract[]>;
}

export function initializeConsultant(sequelize: Sequelize) {
  Consultant.init(
    {
      consultantId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      gender: { type: DataTypes.STRING, allowNull: true },
      dateOfBirth: { type: DataTypes.DATE, allowNull: true },
      industryName: { type: DataTypes.STRING, allowNull: true },
      country: { type: DataTypes.STRING, allowNull: true },
      image: { type: DataTypes.STRING, allowNull: true },
      profession: { type: DataTypes.STRING, allowNull: true },
      description: { type: DataTypes.STRING, allowNull: true },
      education: { type: DataTypes.STRING, allowNull: true },
      resume: { type: DataTypes.STRING, allowNull: true },
      agreeToTerms: { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: false },
      userId: { type: DataTypes.INTEGER, allowNull: true },
      consultationFee: { type: DataTypes.DECIMAL, allowNull: true },
      slotDuration: { type: DataTypes.INTEGER, allowNull: true },
      firebaseKey: { type: DataTypes.STRING, allowNull: true },
      bankAccountName: { type: DataTypes.STRING, allowNull: true },
      accountTitle: { type: DataTypes.STRING, allowNull: true },
      accountNumber: { type: DataTypes.STRING, allowNull: true },
      headLine: { type: DataTypes.STRING, allowNull: true },
      platformFee: { type: DataTypes.DECIMAL, allowNull: true },
      contractStatus: { type: DataTypes.ENUM('not_signed', 'signed'), allowNull: true, defaultValue: 'not_signed' },
      walletAmount: { type: DataTypes.DECIMAL, allowNull: true, defaultValue: 0 },
      status: { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: false },
      approvalStatus: { type: DataTypes.ENUM('pending', 'approved', 'rejected'), allowNull: false, defaultValue: 'pending' },
      workingDays: { type: DataTypes.STRING, allowNull: true },
    },
    { underscored: true, tableName: 'consultants', sequelize },
  );
}

// ConsultantWorkingHours model matching your database table
export class ConsultantWorkingHours extends Model<InferAttributes<ConsultantWorkingHours>, InferCreationAttributes<ConsultantWorkingHours>> {
  declare id?: CreationOptional<number>;
  declare consultantId?: ForeignKey<Consultant['consultantId']>;
  declare day?: CreationOptional<string>;
  declare startTime?: CreationOptional<string>;
  declare endTime?: CreationOptional<string>;
  declare breakStartTime?: CreationOptional<string>;
  declare breakEndTime?: CreationOptional<string>;
}

export function initializeConsultantWorkingHours(sequelize: Sequelize) {
  ConsultantWorkingHours.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      consultantId: { 
        type: DataTypes.INTEGER, 
        allowNull: false, 
        field: 'consultant_id' // This is the actual column name in DB (camelCase)
      },
      day: { type: DataTypes.STRING, allowNull: false },
      startTime: { type: DataTypes.STRING, allowNull: false, field: 'start_time' },
      endTime: { type: DataTypes.STRING, allowNull: false, field: 'end_time' },
      breakStartTime: { type: DataTypes.STRING, allowNull: true, field: 'break_start_time' },
      breakEndTime: { type: DataTypes.STRING, allowNull: true, field: 'break_end_time' },
    },
    { 
      underscored: true, 
      tableName: 'consultant_working_hours', 
      sequelize, 
      timestamps: false,
      freezeTableName: true,
    },
  );
  
  // Override sync to prevent modifications
  ConsultantWorkingHours.sync = async () => ConsultantWorkingHours as any;
}

// Relations
export function establishRelationsConsultant() {
  Consultant.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  User.hasMany(Consultant, { sourceKey: 'userId', foreignKey: 'userId', as: 'consultants' });

  Consultant.hasMany(WithdrawRequest, { sourceKey: 'consultantId', foreignKey: 'consultantId', as: 'withdrawRequestsConsultant' });
  
  // CRITICAL: The consultants table uses consultant_id (snake_case)
  // but consultant_working_hours uses consultantId (camelCase)
  // We need to explicitly map these differently named columns
  Consultant.hasMany(ConsultantWorkingHours, { 
    foreignKey: 'consultantId', // Column in consultant_working_hours table
    sourceKey: 'consultantId',  // Field in Consultant model (maps to consultant_id in DB)
    as: 'workingHours',
    constraints: false
  });
  
  ConsultantWorkingHours.belongsTo(Consultant, { 
    foreignKey: 'consultantId', // Column in consultant_working_hours table
    targetKey: 'consultantId',  // Field in Consultant model (maps to consultant_id in DB)
    as: 'consultant',
    constraints: false
  });
  
  Consultant.hasMany(ConsultantService, { foreignKey: 'consultantId', as: 'consultantServices' });
  Consultant.hasMany(UserContract, { foreignKey: 'consultantId', as: 'contracts' });
}